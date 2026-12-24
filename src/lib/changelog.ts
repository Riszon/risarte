import type { UserRole } from "@/lib/roles";

/**
 * O REGISTRO DE NOVIDADES — o que mudou no sistema, em linguagem de quem opera.
 *
 * ⚠️ POR QUE ISTO É CÓDIGO E NÃO TABELA DO BANCO.
 *
 * Código viaja sozinho para os DOIS ambientes a cada push (ver seção 0b do
 * `CLAUDE.md`); dado não viaja. Se as novidades morassem numa tabela, o ambiente
 * de treino mostraria uma lista vazia — ou pior, uma lista diferente da
 * produção — e a equipe treinaria achando que o sistema é outro.
 *
 * O segundo motivo é atrito: exigir uma migração a cada entrega só para
 * registrar "entreguei" mataria a disciplina em duas semanas. Aqui, acrescentar
 * a novidade é editar o mesmo arquivo em que se bumpa a versão.
 *
 * ⚠️ E HÁ UM TESTE QUE OBRIGA. `changelog.test.ts` recusa `APP_VERSION` sem
 * entrada correspondente aqui. A regra da seção 0c do `CLAUDE.md` deixa de
 * depender de alguém lembrar: o portão de entrega quebra.
 *
 * ESCREVER PENSANDO NA RECEPCIONISTA, não no programador. "A tela de login
 * passou a dizer qual foi o problema" — não "refatorado o tratamento de erro do
 * `signInWithPassword`". Quem lê isto quer saber o que muda no dia dela.
 */

export type TipoDeMudanca = "novidade" | "melhoria" | "correcao" | "aviso";

export const TIPO_ROTULO: Record<TipoDeMudanca, string> = {
  novidade: "Novidade",
  melhoria: "Melhoria",
  correcao: "Correção",
  aviso: "Atenção",
};

export type Mudanca = {
  tipo: TipoDeMudanca;
  /** Uma frase, para quem opera. Sem jargão. */
  texto: string;
  /** Quem sente a mudança. `"todos"` quando alcança a operação inteira. */
  papeis: UserRole[] | "todos";
  /** A seção do manual que mudou junto — o elo que a regra 0c exige. */
  manual?: string;
};

export type Versao = {
  versao: string;
  /** ISO `aaaa-mm-dd`. Data da publicação, não do commit. */
  data: string;
  /** A migração mais alta desta entrega, ou `null` quando não houve. */
  migracao: string | null;
  /** Uma linha que resume a entrega. */
  titulo: string;
  mudancas: Mudanca[];
};

/**
 * MAIS RECENTE PRIMEIRO. A primeira entrada tem de casar com `APP_VERSION`.
 *
 * O registro começa em 25/08/2026, quando o sistema entrou em preparação de
 * lançamento. O que veio antes foi obra, e obra não interessa a quem opera —
 * está no `ESTADO_DO_PROJETO.md`, que é o documento de quem constrói.
 */
export const CHANGELOG: Versao[] = [
  {
    versao: "0.534.0",
    data: "2026-12-24",
    migracao: null, // sem migração do core: a desta entrega é do Asaas (4043, ASAAS_MIGRATION)
    titulo: "Venda direta: o cliente paga em mais de uma forma",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na venda direta, o botão Dividir em mais de uma forma junta dinheiro, Pix, cartão à vista, cartão parcelado, maquininha, boleto e permuta na mesma venda. Você diz o valor de cada parte e a última completa o total sozinha.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "Depois do termo assinado, a caixa Pagamento mostra uma linha por forma, cada uma com o seu botão ou link. Receba em qualquer ordem.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "melhoria",
        texto:
          "A venda dividida conclui no primeiro recebimento e continua em Para receber enquanto falta alguma parte de hoje, com o valor que falta.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "A Recepção pode montar uma venda com uma parte em permuta. Quem confirma o recebimento da permuta continua sendo só o Gerente.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.533.0",
    data: "2026-12-24",
    migracao: null, // sem migração do core: a desta entrega é do Asaas (4042, ASAAS_MIGRATION)
    titulo: "Venda direta: a caixa Pagamento sempre mostra o que fazer",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Trocar a forma de pagamento numa venda direta que já teve cobrança era recusado, e a venda ficava parada, sem link, Pix nem recebimento em dinheiro. Agora a troca funciona, com o termo assinado ou não.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "melhoria",
        texto:
          "O link do cartão parcelado aparece direto na caixa Pagamento, com Copiar link, WhatsApp e, se ele ainda não existe, o botão para gerar. Antes ficava escondido em Todas as cobranças da venda.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "melhoria",
        texto:
          "O botão Trocar a forma de pagamento saiu de Mais e fica à vista. Se faltar algo no pagamento da venda, a janela diz o que é e mostra o botão para resolver.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "correcao",
        texto:
          "A recepcionista que não lançou a venda também vê a cobrança (link e Pix) e pode receber. Antes o bloco sumia para ela, sem aviso.",
        papeis: ["receptionist"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "A SDR passa a lançar, fechar e cancelar a venda direta nas unidades que ela atende.",
        papeis: ["sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.532.1",
    data: "2026-12-24",
    // Sem migração do CORE: a desta entrega é do Empresarial (1054, EMPRESARIAL_MIGRATION). Empresarial 0.117.0.
    migracao: null,
    titulo: "Empresarial: corrigir o CPF do dependente leva o vínculo junto",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No Empresarial, corrigir o CPF de um dependente já vinculado não mudava o prontuário ligado ao programa: o selo e o desconto ficavam no cadastro criado com o CPF errado. Agora, ao salvar o CPF certo, o vínculo passa para o prontuário que já tem esse CPF e a tela avisa para onde foi. Se ninguém tem o CPF novo, o CPF do prontuário ligado é corrigido junto. O prontuário criado por engano não é apagado: fica sem vínculo com o programa.",
        papeis: [],
        manual: "Manual do Empresarial, 9. Titulares e dependentes",
      },
    ],
  },
  {
    versao: "0.532.0",
    data: "2026-12-23",
    migracao: null,
    titulo: "Venda direta: cancelar em qualquer ponto, maquininha e termo sempre certo",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O botão Cancelar venda agora fica à vista em todas as etapas da venda direta (antes ficava escondido em Mais, e faltava na hora de definir o pagamento). Ele pede o motivo e avisa o que vai acontecer.",
        papeis: ["receptionist", "unit_manager"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "Venda concluída por engano: se foi recebida hoje na clínica (dinheiro, permuta ou maquininha) e nenhum procedimento foi feito, o Gerente clica em Desfazer a venda, e o sistema estorna o recebimento e cancela tudo junto. Pago pelo Asaas, em outro dia ou com procedimento feito, continua pelo distrato.",
        papeis: ["unit_manager", "receptionist", "finance_franchisor"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "correcao",
        texto:
          "Recebi na maquininha voltou a funcionar na venda direta: antes o sistema recusava a baixa, dizendo que a venda não estava fechada.",
        papeis: ["receptionist", "unit_manager"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "correcao",
        texto:
          "Trocou a forma de pagamento com o termo já enviado e ainda não assinado? O termo antigo é cancelado e um novo sai sozinho, com a forma certa. Antes o cliente assinava o termo com a forma antiga.",
        papeis: ["receptionist", "unit_manager"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.531.0",
    data: "2026-12-22",
    migracao: null,
    titulo: "Comercial: aviso do cartão parcelado, onde cada pagamento é recebido e o orçamento sem odontograma",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No Cartão parcelado pelo Asaas, a 1ª parcela vence até o dia 28. A tela passou a avisar isso em vermelho na lista de cobranças, dizendo o que fazer (escolher até o dia 28 ou a partir do dia 1º do mês seguinte), e o Salvar negociação não salva enquanto a data não servir. Antes a recusa só aparecia na hora do aceite, sem explicar. Ao mudar a data da 1ª parcela do cartão, as outras acompanham sozinhas.",
        papeis: ["commercial_consultant", "unit_manager", "receptionist"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "Na venda direta, cada botão de forma de pagamento diz onde o pagamento é recebido: link do Asaas (Pix, cartão à vista, cartão parcelado e boleto) ou na clínica (dinheiro e maquininha). Se o paciente vai passar o cartão na maquininha da clínica, escolha Maquininha.",
        papeis: ["receptionist", "unit_manager", "commercial_consultant"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "O orçamento impresso pode sair sem o odontograma e sem o valor de cada procedimento: use os dois botões da faixa O que sai no papel, no alto do orçamento. Os totais saem sempre.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.530.1",
    data: "2026-12-21",
    migracao: "0451",
    titulo: "Procedimentos: o tempo de cadeira não some mais; o 1º vencimento do acordo ortodôntico",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O tempo de cadeira do procedimento passou a ser sempre a soma das sessões do protocolo, mantida pelo sistema. Salvar o cadastro do procedimento logo depois do protocolo apagava esse tempo, e a Precificação dizia que o procedimento não tinha tempo de cadeira. Os procedimentos que estavam assim foram acertados.",
        papeis: ["planner_dentist", "finance_franchisor", "unit_manager"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "correcao",
        texto:
          "No acordo ortodôntico da negociação, escolher uma data no 1º vencimento dava \"1º vencimento: escolha uma data.\" mesmo com a data preenchida. Agora a data escolhida é aceita.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.530.0",
    data: "2026-12-21",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5011, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "Documentos: os contratos da franquia e da parceria saem para assinar pela ZapSign",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na ficha do franqueado, cada documento com modelo publicado ganhou o botão Enviar para assinar: quem envia preenche o que o sistema não sabe (taxa, prazo, território e, no contrato, a vigência), escolhe as testemunhas da franqueadora, confere o PDF e envia. Quando todos assinam, o contrato entra sozinho no documento, já aceito, e a data preenche o processo (entrega da COF, pré-contrato, contrato).",
        papeis: ["franchisee"],
        manual: "13l. Franquia e contratos",
      },
      {
        tipo: "novidade",
        texto:
          "Documentos, Franquia ganhou Parceiros: um contrato de parceria por parceiro do cadastro de fornecedores, cada um com a sua vigência, enviado para assinar pela ZapSign.",
        papeis: ["franchisee"],
        manual: "13l. Franquia e contratos",
      },
      {
        tipo: "aviso",
        texto:
          "O sistema não deixa sair: contrato com campo em branco, qualificação incompleta, franqueado encerrado, e pré-contrato ou contrato antes de 10 dias da entrega da COF. O contrato da franquia só aparece para quem pode ver o documento, não para toda a equipe de assinaturas.",
        papeis: ["franchisee"],
        manual: "13l. Franquia e contratos",
      },
      {
        tipo: "novidade",
        texto:
          "Quando um modelo é publicado de novo exigindo nova assinatura, quem assinou a versão anterior aparece como pendente, com o botão Enviar a versão N. O contrato antigo continua no histórico até o novo ser assinado; o sistema não envia sozinho.",
        papeis: ["franchisee"],
        manual: "13l. Franquia e contratos",
      },
    ],
  },
  {
    versao: "0.529.1",
    data: "2026-12-20",
    migracao: "0450",
    titulo: "Comercial: o repasse na margem nunca sai abaixo do padrão do procedimento",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na margem da venda, quando o item ainda não tem dentista, o repasse estimado passou a ser o maior valor entre o nível de carreira mais caro e o repasse padrão do procedimento (o de quem não tem nível). Antes, um procedimento com repasse padrão maior que a tabela de níveis aparecia com repasse menor, e a margem saía maior do que pode ser.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.529.0",
    data: "2026-12-20",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5010, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "Documentos: os modelos de contrato da franquia e da parceria",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Documentos, Franquia ganhou Modelos de contrato: o recibo da COF, o pré-contrato, o contrato de franquia, o anexo de proteção de dados, o termo do Asaas, a confidencialidade e a parceria. O texto tem versões: escrever grava um rascunho, quem escreveu não aprova, e só a versão publicada vai para assinatura. Os modelos nascem só com o esqueleto; o texto é da rede e do jurídico.",
        papeis: ["franchisee"],
        manual: "13l. Franquia e contratos",
      },
      {
        tipo: "novidade",
        texto:
          "A ficha do franqueado ganhou a Qualificação (nacionalidade, estado civil, profissão, RG e endereço; na empresa, a sede e quem a representa), mostrando o parágrafo como vai sair no contrato e o que falta.",
        papeis: ["franchisee"],
        manual: "13l. Franquia e contratos",
      },
    ],
  },
  {
    versao: "0.528.0",
    data: "2026-12-19",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4040, ASAAS_MIGRATION).
    migracao: null,
    titulo: "PPR+: o cartão de crédito recorrente pelo Asaas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No PPR+, o cartão de crédito recorrente passa a ser cobrado pelo Asaas quando a unidade liga a chave: a 1ª mensalidade sai pelo link do cartão (o cliente digita o cartão na fatura do Asaas), o cartão fica guardado, e as seguintes são cobradas nele no dia do vencimento. Recusado, o riSZon tenta de novo nos dias 2, 4 e 6; depois manda um Pix pelo link e o link para trocar o cartão.",
        papeis: ["unit_manager", "receptionist"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
      {
        tipo: "novidade",
        texto:
          "Em Financeiro › Cobranças automáticas, o quadro \"Cartão de crédito recorrente pelo Asaas\": o Admin Master marca \"Tokenização liberada\", o Gerente liga \"Cartão recorrente a partir de…\" e confirma, para quem pagava por fora, \"Cancelei a cobrança recorrente fora do riSZon\" (para o cliente não pagar em dobro).",
        papeis: ["unit_manager"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "Na adesão do PPR+, o quadro \"Cartão de crédito recorrente\" mostra o cartão guardado (só a bandeira e o final), as tentativas recusadas e o botão \"Mandar o link para trocar o cartão\".",
        papeis: ["unit_manager", "receptionist", "clinical_coordinator"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
    ],
  },
  {
    versao: "0.527.0",
    data: "2026-12-19",
    migracao: "0449",
    titulo: "Comercial: o valor do cartão e o repasse na margem da venda",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na margem da venda, o repasse do procedimento que só tem valor cadastrado por nível entrava como R$ 0,00 quando o item ainda não tinha dentista. Agora o repasse é estimado pelo nível de carreira mais caro daquele procedimento, na negociação e na venda direta.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "No quadro do Comercial, quando a negociação foi devolvida ao Centro de Planejamento, o valor do cartão vem com o aviso \"rodada anterior · falta salvar\": ele só passa ao valor novo depois que a negociação é salva.",
        papeis: ["commercial_consultant"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.526.1",
    data: "2026-12-19",
    migracao: null,
    titulo: "Documentos: o checklist diz por que o contrato está pendente",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A linha do contrato no checklist passou a dizer o motivo: rescindido ou encerrado (com a data), até quando avisar para não renovar, e a janela da ação renovatória da locação. A ficha de um contrato encerrado, ou que renova sozinho, deixou de contar os dias para vencer, e a do franqueado encerrado deixou de dizer que os documentos estão na unidade.",
        papeis: ["unit_manager", "franchisee"],
        manual: "13l. Franquia e contratos",
      },
    ],
  },
  {
    versao: "0.526.0",
    data: "2026-12-19",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5009, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "Documentos: a franquia da COF à inauguração e os contratos com vigência",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Documentos ganhou a tela Franquia: cada candidato e franqueado tem um código FQ-, com a entrega da COF, o pré-contrato, o contrato, o 1º pagamento e os documentos dele. O sistema não aceita assinar nem receber antes de 10 dias da entrega da COF, como manda a lei da franquia.",
        papeis: ["franchisee"],
        manual: "13l. Franquia e contratos",
      },
      {
        tipo: "novidade",
        texto:
          "A tela Implantação mostra cada unidade em 7 etapas (COF, contrato, ponto, licenças, equipe, Asaas e inauguração), medidas pelo que já está no sistema. Etapa que o sistema não mede pode ser dada como pronta, com o motivo à vista.",
        papeis: ["franchisee"],
        manual: "13l. Franquia e contratos",
      },
      {
        tipo: "novidade",
        texto:
          "Contrato enviado em Documentos passou a ter vigência: início, fim, se renova sozinho (e o aviso prévio) e com quem é (um fornecedor do cadastro ou o nome da outra parte). Aditivo fica no histórico do contrato, encerrar ou rescindir pede o motivo, e a locação do ponto mostra a janela da ação renovatória. A tela Contratos reúne todos, com planilha.",
        papeis: ["unit_manager", "franchisee"],
        manual: "13l. Franquia e contratos",
      },
      {
        tipo: "melhoria",
        texto:
          "COF, contrato de franquia, pré-contrato, anexos, termo do Asaas e locação do ponto passaram a ser vistos só pelo franqueado e pela franqueadora (antes, toda a equipe da unidade via). O termo do Asaas aceito em Documentos preenche sozinho o registro na Central.",
        papeis: ["unit_manager", "franchisee"],
        manual: "13l. Franquia e contratos",
      },
    ],
  },
  {
    versao: "0.525.0",
    data: "2026-12-18",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5008, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "Documentos: os equipamentos e seus laudos, a ciência da Série e a equipe no dossiê",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Documentos ganhou a tela Equipamentos: cada autoclave, raio X, avental, incubadora e compressor tem um código EQ-, os laudos dele e a validade de cada um. O que o equipamento é define o que o sistema pede; dá para dar baixa (os laudos ficam guardados), mudar de unidade e baixar o inventário em planilha.",
        papeis: ["unit_manager", "clinical_coordinator"],
        manual: "13k. Equipamentos e seus laudos",
      },
      {
        tipo: "melhoria",
        texto:
          "No checklist, os laudos dos equipamentos aparecem com a contagem (\"1 de 2 equipamentos em dia\"). Não cadastrar não some com a exigência: unidade que diz ter raio X e não cadastrou fica com os laudos pendentes, e toda unidade precisa de uma autoclave cadastrada. Enquanto a rede não definir a data, ficam em implantação.",
        papeis: ["unit_manager", "clinical_coordinator", "franchisee"],
        manual: "13k. Equipamentos e seus laudos",
      },
      {
        tipo: "novidade",
        texto:
          "A ciência da equipe sobre a Série de Boas Práticas passou a valer pela leitura: fica pendente só quando alguém está com a leitura atrasada (mais de 15 dias). O comprovante de ciência sai em PDF, da equipe ou de uma pessoa, com a data de cada leitura.",
        papeis: ["unit_manager", "clinical_coordinator", "franchisee"],
        manual: "13i. POPs e orientações: ler e confirmar",
      },
      {
        tipo: "melhoria",
        texto:
          "O dossiê de fiscalização traz a relação da equipe e os laudos de cada equipamento. Os documentos pessoais (ASO, vacinação, contratos) só entram marcando \"Incluir documentos pessoais da equipe\", e isso fica registrado. O painel da unidade e o da rede ganharam os quadros Equipe e Equipamentos.",
        papeis: ["unit_manager", "franchisee"],
        manual: "13h. Documentos da unidade",
      },
    ],
  },
  {
    versao: "0.524.2",
    data: "2026-12-18",
    // Sem migração (a 0448 é da 0.524.0; a 0.524.1 é do módulo Documentos). Empresarial 0.116.1 (o termo de inclusão).
    migracao: null,
    titulo: "Agenda, termo de inclusão e função de apoio no treino",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na Agenda, o atendimento que termina exatamente no horário em que começa o próximo na mesma sala era recusado com \"sala já está ocupada\", com a sala livre. Agora agenda normalmente; e um encaixe (urgência ou emergência) não ocupa mais a sala para quem agenda.",
        papeis: [],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "No Empresarial, o botão \"Abrir\" do termo de inclusão levava quem não cuida da carteira de empresas (como o Financeiro) para a tela do Empresarial. Agora quem vê a empresa abre o termo e salva o PDF; aceitar e cancelar continuam com quem cuida da empresa.",
        papeis: [],
        manual: "Manual do Empresarial, 11. Quantidade contratada e termo de inclusão",
      },
      {
        tipo: "correcao",
        texto:
          "Quem recebe uma função de apoio passa a tê-la também no riSZon TREINO, onde cumpre a missão da certificação. Antes ela só existia no sistema real, fechada até certificar, e não havia onde praticar.",
        papeis: [],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.524.1",
    data: "2026-12-18",
    migracao: "0448",
    titulo: "Documentos: a fila de conferência diz que o documento da pessoa vale em todas as unidades dela",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na fila \"Para conferir\" dos Documentos, o documento de uma pessoa da equipe aparecia com uma unidade só, mesmo valendo em todas as unidades onde ela trabalha. Agora a linha mostra o nome e o código da pessoa e diz que o documento vale em todas as unidades dela.",
        papeis: ["unit_manager"],
        manual: "13j.2. No checklist da unidade",
      },
    ],
  },
  {
    versao: "0.524.0",
    data: "2026-12-18",
    migracao: "0448",
    titulo: "PPR+: cadastrar quem já era membro sem recomeçar a carência",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Ao oferecer o PPR+, o Gerente e o Admin Master podem marcar \"Este cliente já era do PPR+\", com a data \"Membro do PPR+ desde\" e o motivo. A carência conta da data original, a 1ª mensalidade fica marcada como paga fora (a adesão ativa só com o contrato) e o riSZon cobra a partir da mensalidade do mês seguinte.",
        papeis: ["unit_manager"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "A adesão trazida não conta como venda nova: fica fora das adesões novas do Painel do PPR+ e da meta \"Adesões ao PPR+\". O cartão do beneficiário, a validação, o selo do cliente e o Painel mostram \"Membro desde\", e a lista de novos beneficiários mostra o selo \"trazido de fora\".",
        papeis: ["unit_manager", "receptionist", "clinical_coordinator"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
      {
        tipo: "novidade",
        texto:
          "Numa adesão já ativa, o Gerente e o Admin Master podem marcar \"Já era membro desde…\". Mudar a data ou desmarcar é só do Admin Master, e cada mudança fica no histórico da adesão.",
        papeis: ["unit_manager"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
    ],
  },
  {
    versao: "0.523.0",
    data: "2026-12-18",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5007, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "Documentos da equipe: o CRO, o ASO e os outros documentos de cada pessoa",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O módulo Documentos passa a controlar os documentos de cada pessoa da equipe: inscrição no CRO, ASO, vacinação, contrato e outros. O sistema monta a lista de cada um pela categoria (dentista, TSB, ASB) e pelo vínculo da ficha em Risartanos. No checklist da unidade aparece uma linha por tipo, com a contagem (por exemplo, 7 de 8 em dia).",
        papeis: [],
        manual: "13j. Documentos da equipe (por pessoa)",
      },
      {
        tipo: "novidade",
        texto:
          "Nova tela Documentos, Equipe: a situação de cada pessoa da unidade, o envio do documento, a conferência do que a pessoa enviou e os documentos que só alguns têm (especialidade, sedação, dosímetro). Só para quem tem a permissão; as duas permissões novas nascem desligadas.",
        papeis: [],
        manual: "13j. Documentos da equipe (por pessoa)",
      },
      {
        tipo: "aviso",
        texto:
          "Os documentos por pessoa começam em implantação: aparecem no checklist e ainda não mudam a nota. A franqueadora define a data de entrada na nota em Tipos de documento. ASO, vacinação e contratos passam a ter sigilo Pessoal: só a própria pessoa e quem tem a permissão de ver documentos pessoais abrem o arquivo.",
        papeis: [],
        manual: "13j. Documentos da equipe (por pessoa)",
      },
      {
        tipo: "novidade",
        texto:
          "Quando a rede liberar, aparece em Para ler o botão Meus documentos: cada pessoa vê o que é pedido dela, a validade, e envia o próprio documento, que vale depois de conferido.",
        papeis: "todos",
        manual: "13j. Documentos da equipe (por pessoa)",
      },
    ],
  },
  {
    versao: "0.522.2",
    data: "2026-12-18",
    // Sem migração: a correção é só do código do módulo Documentos (Documentos 0.5.2).
    migracao: null,
    titulo: "Documentos da unidade: o arquivo enviado volta a abrir",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Em Documentos da unidade, o botão \"Abrir arquivo\" respondia \"Arquivo não encontrado\" mesmo com o arquivo enviado. Agora o arquivo abre numa aba nova, de onde também dá para baixar, e cada abertura fica registrada na Auditoria.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
    ],
  },
  {
    versao: "0.522.1",
    data: "2026-12-17",
    // Sem migração (correção de tela do módulo Documentos).
    migracao: null,
    titulo: "POPs e orientações: quem erra a pergunta relê o documento",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na leitura de um documento com pergunta, depois de errar a resposta a pergunta voltava logo, sem precisar ler de novo. Agora a tela volta ao começo e a pergunta só reaparece depois de rolar o documento até o fim.",
        papeis: "todos",
        manual: "13i. POPs e orientações: ler e confirmar",
      },
    ],
  },
  {
    versao: "0.522.0",
    data: "2026-12-17",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5006, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "POPs e orientações: a unidade adota, a pergunta de verificação e a leitura nos painéis",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Nova tela POPs na unidade (botão no alto de Para ler): os documentos que a rede publicou para a unidade, o botão Adoto este documento na unidade e a seção Na unidade, para escrever o que só vale aí (ramal do plantão, onde fica o kit). A permissão de adotar nasce sem nenhuma função marcada.",
        papeis: [],
        manual: "13i. POPs e orientações: ler e confirmar",
      },
      {
        tipo: "novidade",
        texto:
          "Alguns documentos trazem uma pergunta no fim. Escolha a resposta e clique em Responder e confirmar; se errar, releia e tente de novo. A leitura só conta depois do acerto.",
        papeis: "todos",
        manual: "13i. POPs e orientações: ler e confirmar",
      },
      {
        tipo: "melhoria",
        texto:
          "No checklist, a Série de Boas Práticas fica em dia quando os documentos da Série estão publicados para a unidade, adotados e com a revisão em dia. Os POPs publicados para a unidade aparecem no checklist e a revisão vencida entra na nota.",
        papeis: [],
        manual: "13i. POPs e orientações: ler e confirmar",
      },
      {
        tipo: "melhoria",
        texto:
          "A leitura da equipe aparece no Painel da unidade (por função e quem está atrasado), no Painel da rede (por unidade e os documentos com pior leitura) e na ficha de cada documento (adoção e leitura por unidade).",
        papeis: [],
        manual: "13i. POPs e orientações: ler e confirmar",
      },
    ],
  },
  {
    versao: "0.521.2",
    data: "2026-12-17",
    // Sem migração do CORE: a correção é do módulo Documentos (5005, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "POPs e orientações: a ficha do documento volta a abrir",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Em POPs e orientações, abrir um documento para escrever, enviar ou aprovar mostrava \"página não encontrada\". Agora a ficha abre normalmente. A lista, o Para ler e a confirmação da leitura não tinham o problema.",
        papeis: [],
        manual: "13i. POPs e orientações: ler e confirmar",
      },
    ],
  },
  {
    versao: "0.521.1",
    data: "2026-12-16",
    migracao: null,
    titulo: "O detalhe do agendamento cancelado mostra quem desmarcou",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na Agenda, ao abrir um agendamento cancelado, a linha \"Quem desmarcou\" (paciente, clínica ou comercial, com o motivo, quem cancelou e quando) não aparecia; agora aparece.",
        papeis: ["receptionist", "sdr", "unit_manager", "clinical_coordinator", "commercial_consultant"],
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.521.0",
    data: "2026-12-16",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5004, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "POPs e orientações: a rede escreve, aprova e publica, e cada pessoa lê e confirma",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Novo item Para ler no menu: os POPs, planos, protocolos, manifesto, regimento e orientações publicados para a sua função e a sua unidade. Leia até o fim e clique em Li e entendi; o prazo é de 15 dias, com lembrete aos 10. Também aparece um cartão no Início quando há algo para ler.",
        papeis: [],
        manual: "13i. POPs e orientações: ler e confirmar",
      },
      {
        tipo: "novidade",
        texto:
          "Para quem tem as permissões novas, POPs e orientações: escrever o documento no sistema (ou anexar o arquivo pronto), definir o público por função e lugar, enviar para revisão e aprovação, publicar e acompanhar quem leu. Quem escreveu não aprova.",
        papeis: [],
        manual: "13i. POPs e orientações: ler e confirmar",
      },
      {
        tipo: "novidade",
        texto:
          "A revisão periódica avisa quem elaborou e quem aprovou aos 60 e aos 30 dias. Revisado, sem mudanças registra a data sem pedir nova leitura à equipe.",
        papeis: [],
        manual: "13i. POPs e orientações: ler e confirmar",
      },
    ],
  },
  {
    versao: "0.520.0",
    data: "2026-12-16",
    migracao: "0447",
    titulo: "Chamar em outra sala, dizer quem desmarcou e ver o andamento do envio de arquivos",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No Atendimento, se a sala marcada estiver ocupada (o atendimento anterior atrasou) ou em manutenção, dá para chamar o paciente em outra sala: ao clicar em Chamar com a sala ocupada, a escolha da sala abre sozinha; ou use Chamar em outra sala, no menu do cartão. Só aparecem para escolher as salas livres agora.",
        papeis: ["clinical_coordinator", "dentist", "commercial_consultant", "tsb"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "melhoria",
        texto:
          "Ao cancelar um agendamento, na Agenda ou no Atendimento, o sistema pergunta quem desmarcou: paciente, clínica ou comercial (obrigatório), e um motivo, se quiser. Quem desmarcou aparece no detalhe do agendamento e em Relatórios.",
        papeis: ["receptionist", "sdr", "unit_manager", "clinical_coordinator", "commercial_consultant"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "Ao enviar fotos e arquivos, a tela mostra \"Enviando 2 de 5\" com uma barra, avisa quando há arquivo escolhido que ainda não foi salvo (é preciso clicar em Enviar) e o navegador pergunta antes de fechar a página no meio do envio.",
        papeis: "todos",
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.519.1",
    data: "2026-12-16",
    migracao: null,
    titulo: "Dossiê de fiscalização: documento em renovação que ainda vale não aparece mais como vencido",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No índice do dossiê, o documento em renovação que ainda está dentro da validade passou a sair como \"válido até\" e com a \"Versão em vigor\" anexada; antes saía como \"venceu em\" e \"Versão anterior (vencida)\" mesmo antes de vencer. O índice também deixou de repetir a situação (\"Pendente. Pendente: …\").",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
    ],
  },
  {
    versao: "0.519.0",
    data: "2026-12-16",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5003, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "Documentos: nota de conformidade, painel da unidade, painel da rede e dossiê de fiscalização (por enquanto, só o Admin Master vê)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cada unidade ganhou uma nota de conformidade, com cor: verde a partir de 90%, vermelha abaixo de 70% ou com documento que impede funcionar vencido, pendente ou devolvido. O botão Painel, em Documentos, mostra a nota, o porquê da cor, o que fazer agora, a nota por categoria e a evolução.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
      {
        tipo: "novidade",
        texto:
          "No painel da unidade, Gerar dossiê monta um PDF para a fiscalização (Vigilância, CRO, Bombeiros, Trabalho ou Prefeitura): capa, índice com a situação de cada documento e os documentos em vigor anexados.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Para a franqueadora, o Painel da rede mostra a nota de cada unidade num mapa de calor por categoria, quem ligar hoje, os vencimentos da rede por mês, os tipos com pior adesão e baixa tudo em planilha.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
    ],
  },
  {
    versao: "0.518.0",
    data: "2026-12-16",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4035, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Empresa de produtor rural (CAEPF): a cobrança sai pelo Asaas no documento certo",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Um CAEPF cadastrado com o tipo CNPJ fazia o Asaas recusar a cobrança (\"O CPF/CNPJ informado é inválido\"). Agora a cobrança para antes, com o aviso para trocar o tipo do documento para CAEPF na aba Documentos; feito isso, \"Tentar de novo\" lê o cadastro de novo e a cobrança sai pelo CNPJ da matriz ou pelo CPF do responsável.",
        papeis: ["finance_franchisor"],
        manual: "13g.21. O Risarte Empresarial pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "O cadastro da empresa confere os dígitos do CNPJ, do CAEPF e do CPF, e avisa quando o número digitado como CNPJ é um CAEPF. A lista \"Antes de ligar: o cadastro das empresas\", na Central, mostra as empresas com o documento nessa situação.",
        papeis: ["finance_franchisor"],
        manual: "13g.21. O Risarte Empresarial pelo Asaas",
      },
    ],
  },
  {
    versao: "0.517.2",
    data: "2026-12-16",
    migracao: null,
    titulo: "A observação da conta a pagar aparece na lista",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A observação escrita ao lançar uma conta a pagar era guardada, mas não aparecia em lugar nenhum. Agora ela aparece na própria linha da conta, em Contas a pagar, logo abaixo de quem lançou.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.517.1",
    data: "2026-12-16",
    migracao: null,
    titulo: "Documentos: a confirmação diz o que aconteceu (por enquanto, só o Admin Master vê)",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Ao devolver uma versão, recusar ou pedir um \"não se aplica\" e voltar a exigir um documento, a mensagem de confirmação passou a dizer o que aconteceu (por exemplo, \"Versão devolvida: a unidade recebe o motivo no sino\"), em vez de só \"Feito\".",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
    ],
  },
  {
    versao: "0.517.0",
    data: "2026-12-15",
    // Sem migração do CORE: a desta entrega é do módulo Documentos (5002, DOCUMENTOS_MIGRATION).
    migracao: null,
    titulo: "Documentos: avisos de vencimento, conferência pela franqueadora e protocolo de renovação (por enquanto, só o Admin Master vê)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O checklist passou a mostrar quando um documento está a vencer, em renovação, em conferência ou devolvido. Todo dia o sistema avisa no sino, na aba Documentos, quem cuida de cada documento antes de ele vencer (em geral 90, 60 e 30 dias antes) e no dia em que vence.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Os documentos que impedem a unidade de funcionar passam pela conferência da franqueadora: ela aceita ou devolve com o motivo. Enquanto a versão nova é conferida, continua valendo a anterior.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Num documento a vencer ou vencido dá para anexar o protocolo de renovação: os avisos param por até 90 dias. Cada documento pode ter um responsável, que recebe os avisos junto com o Gerente. E a tela Vencimentos mostra o que vence nos próximos 12 meses.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
      {
        tipo: "melhoria",
        texto:
          "Oito tipos de documento novos no catálogo (por exemplo, a comunicação de troca do responsável técnico à vigilância e o laudo de insalubridade). O projeto de blindagem do raio X passou a ser pedido só de quem tem raio X panorâmico ou tomógrafo.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
    ],
  },
  {
    versao: "0.516.0",
    data: "2026-12-15",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4035, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Pix contestado pelo pagador (MED): o bloqueio aparece na cobrança e no Painel de cobranças",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quando o pagador contesta um Pix no banco dele (o MED do Pix), o Asaas bloqueia o valor na conta da unidade. Agora a cobrança aparece com o selo vermelho \"Bloqueada pelo MED\", com o valor e a data, na ficha do cliente, no Painel de cobranças, nas mensalidades, nas Cobranças da venda e no Empresarial. A baixa continua enquanto o Asaas analisa. O Gerente, o Financeiro da Franqueadora e o Admin Master recebem o aviso do bloqueio e da liberação.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "Se a devolução pelo MED for confirmada, a baixa é desfeita, como num estorno. A taxa da rede só vai para a conta a pagar da unidade depois que o riSZon confere no Asaas se a parte da franqueadora voltou; se ela ficou com a franqueadora, a taxa continua retida e não é cobrada de novo.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "novidade",
        texto:
          "Painel de cobranças: o filtro de situação ganhou \"Bloqueadas pelo MED\", e a aba Divergências com o Asaas mostra o saldo bloqueado no Asaas (MED, processo judicial, bloqueio administrativo ou reserva de recebíveis), com o valor de cada bloqueio.",
        papeis: ["finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.515.0",
    data: "2026-12-15",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4031; a mais alta continua a 4033, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Estorno de cartão só até 365 dias, aviso de cartão recusado e ajustes nas taxas do Asaas",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O Asaas só estorna pagamento no cartão de crédito até 365 dias depois do pagamento. Nos últimos 30 dias, a ficha avisa até quando o estorno pode ser pedido; depois do prazo, o botão fica travado e a devolução é pelo Pix da conta da unidade. Vale também para o parcelado e para o distrato.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "novidade",
        texto:
          "Quando o cartão do paciente é recusado de novo na fatura do Asaas, quem fechou a venda e o Gerente recebem um aviso com o limite do Asaas: até 2 tentativas por hora com o mesmo cartão e até 3 cartões diferentes a cada 2 horas. As Cobranças da venda mostram quantas vezes o cartão foi recusado.",
        papeis: ["unit_manager", "commercial_consultant", "receptionist"],
      },
      {
        tipo: "correcao",
        texto:
          "Central › Cobrança e comunicação: a estimativa da tarifa de mensageria (e-mail e SMS) não conta mais as parcelas do cartão parcelado, que vai sem avisos. O texto passa a dizer que a mensageria é cobrada à parte, quando a cobrança é recebida.",
        papeis: ["finance_franchisor"],
      },
      {
        tipo: "correcao",
        texto:
          "Repasses da franquia: a falta pequena no split passa a se chamar \"diferença pequena\" (arredondamento ou antecipação), e não mais \"provável mensageria\". O riSZon passa a registrar quando o Asaas antecipa uma parcela.",
        papeis: ["finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.514.1",
    data: "2026-12-15",
    migracao: null,
    titulo: "Documentos: o botão \"Nova versão\" da ficha do documento voltou a aparecer",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na ficha de um documento, o botão \"Nova versão\" no alto da tela aparecia como uma caixa branca vazia. Agora ele aparece com o nome e o ícone, como os outros botões do cabeçalho.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
      {
        tipo: "aviso",
        texto:
          "O manual passou a dizer que o Admin Master pode aprovar o pedido de \"não se aplica\" que ele mesmo fez. Para as demais funções continua valendo: quem pediu não aprova o próprio pedido.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
    ],
  },
  {
    versao: "0.514.0",
    data: "2026-12-15",
    migracao: null,
    titulo: "Novo módulo Documentos: o checklist de documentos de cada unidade (por enquanto, só o Admin Master vê)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Chegou o menu Documentos: para cada unidade, a lista dos documentos que ela precisa ter (alvará, licença sanitária, CRO, bombeiros...), com o que já foi enviado, o que falta e o que venceu. Enviar de novo cria uma versão nova, e a anterior fica guardada. Por enquanto só o Admin Master vê; a equipe passa a ver quando ele liberar em Permissões.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Nova função na Franqueadora: Qualidade e Conformidade. Ela cuida dos documentos da rede e não vê pacientes.",
        papeis: [],
        manual: "13h. Documentos da unidade",
      },
    ],
  },
  {
    versao: "0.513.0",
    data: "2026-12-15",
    migracao: "0446",
    titulo: "Iniciar follow-up também tira o cliente de \"Em atendimento\"",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No quadro do Comercial, o item Iniciar follow-up do menu do cartão levava o cliente para Follow-up mas deixava a apresentação como \"Em atendimento\" na recepção, e o consultor não conseguia chamar o próximo. Agora ele conclui o atendimento sozinho, como já acontecia ao arrastar o cartão para Follow-up.",
        papeis: ["commercial_consultant", "commercial_assistant", "receptionist", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.512.0",
    data: "2026-12-14",
    migracao: "0445",
    titulo: "Finalizar a apresentação libera o lugar no Atendimento, sem esperar o aceite do cliente",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A aba Apresentação do cliente no Comercial ganhou o botão Finalizar apresentação, que aparece enquanto a apresentação está acontecendo. Um clique salva o resumo, leva o cartão para Apresentados e tira o cliente de \"Em atendimento\": o consultor fica livre para o próximo, mesmo que o cliente demore a dar o aceite.",
        papeis: ["commercial_consultant", "commercial_assistant", "receptionist", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "aviso",
        texto:
          "Finalizar a apresentação exige o resumo preenchido, sempre. Sem ele o sistema não finaliza, nem pelo quadro do Comercial (o item \"Marcar como apresentado\" agora se chama Finalizar apresentação).",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.511.0",
    data: "2026-12-11",
    migracao: "0444",
    titulo: "O aceite do cliente na negociação encerra o atendimento da apresentação",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Depois que o cliente aceitava a negociação, a apresentação comercial continuava \"Em atendimento\" no quadro de Atendimento até o contrato ser assinado e pago, e o consultor aparecia como ocupado para chamar o próximo cliente. Agora o aceite conclui o atendimento sozinho. Atendimento que já estava preso: clique em Concluir no cartão.",
        papeis: ["commercial_consultant", "commercial_assistant", "receptionist", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.510.0",
    data: "2026-12-11",
    migracao: null,
    titulo: "Contrato antigo ainda não assinado pode passar para o cartão pelo Asaas, e a entrada tem meio próprio",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Contrato aceito antes da mudança, com o cartão na maquininha, que ainda não foi assinado nem recebeu nada: na aba Negociação apareceu o botão \"Passar para a regra nova (cartão pelo Asaas)\". A negociação reabre, o cartão passa a ser o do Asaas, você confere, salva e registra o aceite de novo.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "No contrato novo com \"Entrada + parcelas\", a tela pergunta como a entrada é paga: Pix, boleto ou cartão à vista pelo link do Asaas. No \"Cartão parcelado pelo Asaas\" essa escolha é obrigatória, porque as parcelas do cartão são iguais e a entrada é cobrada à parte.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "correcao",
        texto:
          "Quando o parcelamento do cartão pelo Asaas não fechava, o \"Cliente aceitou\" respondia só \"não foi possível registrar o aceite\". Agora a tela diz o motivo e o que fazer.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.509.0",
    data: "2026-12-09",
    migracao: null,
    titulo: "No contrato de tratamento, o cartão vai pelo link do Asaas e o Asaas confirma o pagamento",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No contrato de tratamento, a parcela no cartão aparecia como \"Fora do Asaas (balcão)\" e não tinha link. Agora o cartão do contrato novo é cobrado pelo link do Asaas, como já era na venda direta.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager", "finance_franchisor"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "aviso",
        texto:
          "O \"Cartão parcelado na maquininha\" saiu da lista de formas de pagamento do contrato novo. Fica o \"Cartão parcelado pelo Asaas\". Contrato já assinado na maquininha continua igual até a última parcela.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "No Fechamento, quando quem confirma o pagamento é o Asaas, \"Cobrança emitida\" e \"Pagamento confirmado\" marcam sozinhos e não têm mais botão. Se a unidade ainda não cria a cobrança sozinha, a tela diz onde gerar: na ficha do cliente, aba Financeiro, botão \"Gerar cobrança no Asaas\".",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.508.0",
    data: "2026-12-04",
    migracao: "0442",
    titulo: "A mensagem do Centro de Planejamento inteira, nas Notificações e no Painel do Coordenador",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na tela de Notificações, o aviso com texto longo mostrava só a primeira linha. Agora ele mostra duas linhas e o botão \"Ver mensagem completa\", que abre o texto inteiro, com os parágrafos e os itens como foram escritos.",
        papeis: "todos",
        manual: "A barra de cima",
      },
      {
        tipo: "melhoria",
        texto:
          "No Painel do Coordenador, a fila \"Centro de planejamento\" passou a mostrar, em cada cliente devolvido, a mensagem que o planner deixou ao devolver o caso. A longa abre em \"Ver mensagem completa\".",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.507.1",
    data: "2026-12-02",
    migracao: null,
    titulo: "Central de Configuração: o aviso de conta de teste só aparece quando a conta é de teste",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O alto da Central de Configuração dizia que a conta Asaas ainda era só de teste, mesmo com as contas reais das unidades ativas. O aviso agora só aparece quando alguma unidade tem conta do ambiente de teste do Asaas, que continua marcada com \"(teste)\" na lista.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.507.0",
    data: "2026-12-02",
    migracao: null,
    titulo: "Ficha do cliente: a aba Clínico virou resumo; a avaliação se faz numa tela só",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A avaliação e a reavaliação passam a ser feitas num lugar só, o Cockpit de Avaliação. A aba Clínico da ficha do cliente virou um resumo para consulta (consentimento, rodadas, fotos e exames, considerações, ortodontia indicada e PPR+ sugerido), com o botão Abrir avaliação. Antes as mesmas ferramentas existiam nas duas telas.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "aviso",
        texto:
          "Pela ficha não se registra mais consentimento, consideração, foto ou exame da avaliação, nem se envia ao Centro de Planejamento: tudo isso fica no Cockpit de Avaliação. A anamnese e as informações complementares ao Planner continuam na aba Clínico.",
        papeis: ["clinical_coordinator"],
        manual: "2.9. O prontuário: o que você vê primeiro",
      },
    ],
  },
  {
    versao: "0.506.1",
    data: "2026-12-02",
    migracao: null,
    titulo: "Atendimento: o concluído não aparece mais como pendente",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No Atendimento, o agendamento de um dia anterior que foi concluído hoje continuava com o selo vermelho \"Pendente desde\" na coluna Concluídos. Agora o selo e o card vermelho aparecem só enquanto ele está em aberto; depois de concluído, de registrada a falta ou de cancelado, o card fica normal.",
        papeis: ["receptionist", "unit_manager", "dentist", "clinical_coordinator"],
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.506.0",
    data: "2026-12-02",
    migracao: "0441",
    titulo: "Cockpit de Avaliação: sugerir o PPR+",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na avaliação e na reavaliação, o Coordenador passa a ter o quadro \"Sugerir PPR+\", ao lado do \"Indicar ortodontia\": marca a sugestão e, se quiser, escreve o que observou. Quem já participa do programa aparece como \"Já participa\". É só uma sugestão: não é venda e não impede o envio ao Centro de Planejamento.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "Quando o Coordenador sugere o PPR+, o Consultor vê uma faixa verde no cockpit da apresentação, com a observação, e oferece o programa pelo botão Oferecer PPR+. A faixa some quando o cliente entra no programa.",
        papeis: ["commercial_consultant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "A ficha do cliente mostra \"PPR+ sugerido pelo Coordenador\" no painel Precisa de atenção, enquanto o cliente não participa do programa.",
        papeis: ["clinical_coordinator", "unit_manager", "commercial_consultant"],
        manual: "2.9. O prontuário: o que você vê primeiro",
      },
    ],
  },
  {
    versao: "0.505.0",
    data: "2026-12-02",
    migracao: "0440",
    titulo: "Estorno de pagamento no cartão de débito: o custo aparece antes e entra no financeiro",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Cobrança paga no cartão de débito: antes de pedir o estorno, a ficha avisa que o Asaas cobra R$ 5,00 da unidade, que o pagador recebe um link para informar os dados bancários e que o dinheiro volta em até 3 dias úteis. O estorno só pode ser pedido depois que o Asaas libera o valor na conta da unidade, e a ficha mostra a data. No débito só existe o estorno do valor total.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "A tarifa do estorno no débito passa a entrar no financeiro: quando o estorno conclui, o riSZon lança a despesa da unidade na conta nova 2.4.03 Tarifa de estorno (Asaas). Ela aparece no DRE, no fluxo de caixa e na conta do dinheiro. O valor fica na Central (Rede › Taxas), já preenchido com R$ 5,00; só o Admin Master altera.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "Distrato: valor pago no cartão de débito é devolvido pelo Pix da conta da unidade. A cobrança paga no débito não aparece mais na lista do estorno pelo Asaas.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.504.0",
    data: "2026-12-02",
    migracao: "0440",
    titulo: "Repasses da franquia: o saldo do Asaas é o do ambiente em que você está",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Dentro de uma unidade, a tela Repasses da franquia não mostra mais o saldo da conta Asaas da franqueadora — nem para o Admin Master. Lá aparece o saldo da conta Asaas da própria unidade, para o Admin Master, o Gerente e o Franqueado dela. O saldo da franqueadora aparece só no ambiente da franqueadora, para quem vê a rede. O botão Atualizar saldo confere o saldo do ambiente em que você está.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.503.0",
    data: "2026-12-02",
    migracao: null,
    titulo: "Cockpit de Avaliação redesenhado: quatro áreas, programas do cliente e o que falta sempre à vista",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A tela de avaliação e reavaliação do Coordenador foi reorganizada. O roteiro de 8 passos recolhidos saiu: agora há quatro áreas a um clique (Anamnese, Exame clínico, Fotos e exames, Plano) e, embaixo, uma barra sempre visível com o que já foi feito, o que falta e o botão Enviar ao Centro de Planejamento. O roteiro da consulta continua no botão Roteiro, no alto.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "melhoria",
        texto:
          "\"Indicar tratamento ortodôntico\" passou a ficar no alto da área Exame clínico, e o odontograma ganhou os quatro passos de como marcar escritos acima do desenho. Fora da avaliação e da reavaliação, a tela explica por que o odontograma está só para leitura.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "No alto do Cockpit de Avaliação aparece a linha Programas: se o cliente participa do PPR+ (plano e situação), do Empresarial (com o nome da empresa), se tem caso de Ortodontia e se é do Indica +Risos.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.502.1",
    data: "2026-12-01",
    migracao: null,
    titulo: "Notificações: o pedido de agendamento na aba Agenda",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O aviso \"Pedido de agendamento\", que o Coordenador e o Gerente mandam à Recepção pelo Painel do Coordenador, aparecia em \"Outras\" nas Notificações. Passou a aparecer na aba Agenda, com o ícone de agenda, junto dos outros avisos de horário.",
        papeis: ["receptionist"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.502.0",
    data: "2026-12-01",
    migracao: "0440",
    titulo: "Painel do Coordenador: pedir o horário à recepção",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No Painel do Coordenador, o botão \"Agendar\" abria a Agenda sem o formulário para o Coordenador e o Gerente, que não marcam horário. Para eles o botão passou a ser \"Pedir à recepção\": as recepcionistas da unidade recebem um aviso com o cliente e o tipo de horário, e o aviso abre a Agenda já preenchida. O pedido vai uma vez por dia e sai sozinho quando o horário é marcado.",
        papeis: ["clinical_coordinator", "unit_manager", "receptionist"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "melhoria",
        texto:
          "Quem abre a Agenda por um atalho com o cliente já escolhido, mas não marca horário, passa a ver a explicação: quem marca o horário é a Recepção.",
        papeis: ["clinical_coordinator", "unit_manager", "dentist"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.501.4",
    data: "2026-12-01",
    migracao: null,
    titulo: "Painel do Coordenador: a barra de cada fase mostra a parte dela no total de clientes",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Nos cartões de fase do Painel do Coordenador, a barra passa a mostrar quanto aquela fase representa do total de clientes da unidade, com o percentual escrito ao lado do nome da fase.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.501.3",
    data: "2026-12-01",
    migracao: null,
    titulo: "Painel do Coordenador: cartões de fase sem o selo \"Sua\"",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Nos cartões de fase do Painel do Coordenador, saiu o selo \"Sua\" e a legenda das fases sob responsabilidade do Coordenador. A barra embaixo de cada cartão compara a fase com a mais cheia: a fase com mais clientes fica com a barra completa.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.501.2",
    data: "2026-12-01",
    migracao: null,
    titulo: "Painel do Coordenador: cada fase com a sua cor, como na Jornada",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No Painel do Coordenador, cada cartão de fase usa a cor oficial daquela fase, a mesma do quadro da Jornada. As fases sob a responsabilidade do Coordenador passam a ser marcadas com o selo \"Sua\".",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.501.1",
    data: "2026-12-01",
    migracao: null,
    titulo: "Painel do Coordenador também para o Admin Master",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O Admin Master vê o Painel do Coordenador no menu em qualquer unidade. Com a Franqueadora selecionada, a tela pede para escolher a unidade no seletor do menu lateral, porque o painel é de uma unidade por vez.",
        papeis: [],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.501.0",
    data: "2026-11-30",
    migracao: "0439",
    titulo: "Painel do Coordenador: as pendências, os clientes por fase e os números da unidade numa tela só",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Novo Painel do Coordenador (no menu, logo abaixo do Início). Em cima, o que depende da sua decisão agora, em seis filas: planos para aprovar, decisões do fim do tratamento, reavaliações, contatos a fazer, casos devolvidos pelo Centro de Planejamento e riscos de cancelamento a registrar. Cada fila abre a lista dos clientes, do mais antigo para o mais novo, com o botão da ação em cada linha.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "No mesmo painel: quantos clientes há em cada fase da jornada, quem está sem agendamento (e há quanto tempo), em tratamento, aguardando iniciar, quem fechou tratamento no período, a ocupação da cadeira, os atendimentos e o desempenho por dentista. Clicar num número abre a lista dos clientes.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "aviso",
        texto:
          "O Coordenador Clínico passa a entrar direto no Painel do Coordenador. O Início continua a um clique, em \"Início e novidades\", no topo do painel.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.500.0",
    data: "2026-11-30",
    migracao: "0438",
    titulo: "Venda direta: o código VD desde o lançamento",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Toda venda direta ganha o código (VD-…) assim que é lançada — antes, só quando era concluída. O código aparece no caixa, na fila Para receber e no termo enviado para assinatura.",
        papeis: ["receptionist", "unit_manager", "sdr", "clinical_coordinator"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "correcao",
        texto:
          "Na decisão do fim do tratamento, o cliente com duas vendas diretas aparecia como \"terminou venda direta e venda direta\". Agora cada venda é citada pelo código: \"terminou as vendas diretas VD-00002 e VD-00003\".",
        papeis: ["dentist", "clinical_coordinator", "receptionist"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "aviso",
        texto:
          "Desmarcar o termo assinado da venda direta (só o Gerente, com motivo) passa a ser conferido também pelo banco: nenhum outro caminho consegue desmarcar.",
        papeis: ["unit_manager"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.499.0",
    data: "2026-11-30",
    migracao: null,
    titulo: "Contas a pagar: filtro por conta do plano de contas",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Contas a pagar ganhou o filtro por conta do plano de contas (por exemplo, 2.3 · Laboratório), ao lado do filtro de fornecedor. Escolher um grupo mostra também as contas abaixo dele. O Relatório de contas pagas (PDF e planilha) tem o mesmo filtro, e o cabeçalho diz a conta escolhida.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "2.3",
      },
    ],
  },
  {
    versao: "0.498.0",
    data: "2026-11-30",
    migracao: "0437",
    titulo: "Função de apoio na Franqueadora alcança as unidades",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A função de apoio dada na Franqueadora (por exemplo, um Consultor Comercial que cobre a rede) passou a alcançar as unidades: ela segue o alcance da função principal da pessoa. Antes ela nascia sem unidade nenhuma, e a agenda dizia \"Nenhum usuário com a função Consultor Comercial nesta clínica\" ao marcar a apresentação.",
        papeis: ["receptionist", "unit_manager", "franchisee", "commercial_consultant", "sdr"],
        manual: "2.5",
      },
    ],
  },
  {
    versao: "0.497.0",
    data: "2026-11-27",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4029, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Venda direta: o fecho sem informação errada, e Débito ou Crédito à vista",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Venda direta: na unidade que cobra pelo Asaas, o botão \"Confirmar que recebeu\" saiu — ele concluía a venda sem pagamento nenhum. Quem confirma é o Asaas: pagou, a venda conclui sozinha. Recebeu no balcão? Troque a forma de pagamento. A marca \"Pagamento confirmado\" da tela Comercial → Venda direta segue a mesma regra.",
        papeis: ["receptionist", "unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "correcao",
        texto:
          "Venda direta: quando a criação automática de cobranças está desligada na unidade, a janela não fica mais esperando. Ela avisa e mostra o botão \"Gerar a cobrança agora\", que cria a cobrança e já mostra o link de pagamento.",
        papeis: ["receptionist", "unit_manager", "franchisee"],
      },
      {
        tipo: "novidade",
        texto:
          "Venda direta: o cartão à vista virou dois botões, \"Débito\" e \"Crédito à vista\". Os dois geram a mesma cobrança no Asaas (a fatura mostra as duas opções); a escolha fica registrada na venda como o combinado, e depois de pago a tela mostra também o meio que o paciente usou.",
        papeis: ["receptionist", "unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "Venda direta: o quadro final diz o estado real do dinheiro — quanto foi recebido e por qual meio, o que falta, ou um aviso quando a venda está concluída sem recebimento registrado. Enquanto espera, a janela diz se o link já foi enviado.",
        papeis: ["receptionist", "unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "aviso",
        texto:
          "Na unidade que não cobra pelo Asaas, \"Confirmar que recebeu\" agora pede confirmação. No Pix, a baixa entra no Financeiro na hora; nos outros meios a baixa continua sendo feita em Recebíveis.",
        papeis: ["receptionist", "unit_manager", "franchisee"],
      },
    ],
  },
  {
    versao: "0.496.0",
    data: "2026-11-27",
    migracao: "0436",
    titulo: "Dívidas: a conta vencida entra sozinha",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Toda conta do Contas a Pagar que venceu e não foi paga entra sozinha no Levantamento de Dívidas, no dia seguinte ao vencimento: uma dívida por unidade e fornecedor, com a etiqueta \"Automática — Contas a Pagar\". Pagou ou cancelou a conta no Contas a Pagar, a dívida acompanha.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "melhoria",
        texto:
          "Em Configurações do Levantamento de Dívidas, o prazo \"Conta vencida vira dívida depois de (dias)\"; e em Qualidade dos dados, a lista das contas vencidas que ficaram de fora por não ter fornecedor.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.495.0",
    data: "2026-11-27",
    migracao: null,
    titulo: "Relatos da equipe: a prescrição sem título e a volta ao Atendimento",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Prescrição: o campo de título saiu. O cabeçalho impresso já diz \"PRESCRIÇÃO\", e todos os remédios saem com a mesma letra (antes o 1º remédio, escrito no título, saía em negrito e os outros não). Os outros documentos continuam com título. (OC-00192)",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "melhoria",
        texto:
          "Ao concluir o atendimento pela ficha, o aviso traz o botão \"Voltar ao Atendimento\", para chamar o próximo com um toque. Você continua na ficha, caso ainda falte a prescrição ou o atestado. (OC-00191)",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
    ],
  },
  {
    versao: "0.494.0",
    data: "2026-11-26",
    migracao: "0435",
    titulo: "Cadastro: cliente sem e-mail",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Cadastro do cliente: a marcação \"Cliente sem e-mail\", igual à de \"Cliente sem CPF\", para quem não tem e-mail (muitos idosos). Marcada, o e-mail deixa de ser obrigatório e o cadastro conta como completo para agendar. O CEP e o endereço continuam obrigatórios. (OC-00025)",
        papeis: ["receptionist", "sdr", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.493.0",
    data: "2026-11-25",
    migracao: "0434",
    titulo: "Relatos da equipe: o cliente adiantado no dia da chegada, a transferência sem pendência velha, a conexão que cai e a conta de monitoramento",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Atendimento: o cliente que chega antes do dia marcado aparece em espera no dia da chegada (com \"Marcado para …\"). Antes ficava invisível na visão do dia até ser chamado. (OC-00190)",
        papeis: ["receptionist", "dentist", "clinical_coordinator", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "Transferência de unidade: os agendamentos da unidade antiga que já passaram e ficaram em aberto também são cancelados — antes viravam pendência numa unidade que não atende mais o cliente. (OC-00188)",
        papeis: ["receptionist", "sdr", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "Quando a conexão cai no meio (troca de Wi-Fi para 4G/5G), a tela diz que a falha foi no aparelho; e o envio de relato avisa para conferir na lista se ele foi registrado. (OC-00189, OC-00022)",
        papeis: "todos",
        manual: "9.1. Como reconhecer",
      },
      {
        tipo: "novidade",
        texto: "Plano de contas: nova conta 3.2.06 Monitoramento e segurança (despesa fixa, em Ocupação). (OC-00023)",
        papeis: ["finance_franchisor", "unit_manager"],
      },
    ],
  },
  {
    versao: "0.492.0",
    data: "2026-11-25",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4028, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Venda direta: o cartão à vista",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na venda direta, o botão \"Cartão à vista\" passa a valer em 1×: o paciente paga pelo link do Asaas e escolhe crédito ou débito na fatura. O cartão à vista não tem o desconto à vista automático, porque tem tarifa; o desconto manual continua possível até o teto. Para parcelar, use \"Cartão parcelado\".",
        papeis: ["receptionist", "unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "aviso",
        texto:
          "O cartão em várias cobranças, uma por mês, saiu do botão: continua possível em \"Ajustar parcelas\", escolhendo o meio de cada parcela.",
        papeis: ["receptionist", "unit_manager", "franchisee"],
      },
    ],
  },
  {
    versao: "0.491.0",
    data: "2026-11-23",
    migracao: "0433",
    titulo: "Relatos da equipe: concluir atendimento de mês fechado para todos, o parcelamento cancelado à mão, o Ver anamnese e a conta de coleta de resíduos",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Dentista e Coordenador voltam a concluir atendimento de um mês já fechado no Financeiro — a correção da 0.458.0 só valia para quem vê o financeiro. O kit é baixado no dia da conclusão, e a tela diz quando o mês está fechado. (OC-00186)",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "correcao",
        texto:
          "Cobranças da venda: parcelamento no cartão cancelado à mão não mostra mais \"Gerar parcelamento no Asaas\" (o clique dava \"Esta parcela já tem uma cobrança ativa\"); a tela explica que é preciso trocar o meio das parcelas. (OC-00183)",
        papeis: ["receptionist", "commercial_consultant", "unit_manager", "finance_franchisor"],
        manual: "13g. Cobranças pelo Asaas",
      },
      {
        tipo: "correcao",
        texto:
          "Ficha do cliente: o botão Ver anamnese do painel Precisa de atenção abre a aba Clínico já na anamnese — antes, no celular, parecia que nada acontecia. (OC-00184)",
        papeis: "todos",
        manual: "2.9. O prontuário: o que você vê primeiro",
      },
      {
        tipo: "novidade",
        texto:
          "Plano de contas: nova conta 3.2.05 Coleta de resíduos de saúde (despesa fixa, em Ocupação). (OC-00018)",
        papeis: ["finance_franchisor", "unit_manager"],
      },
      {
        tipo: "melhoria",
        texto:
          "Certificação do Coordenador: o item Revisões de qualidade explica onde fica e quando aparece (só quando um plano do cliente termina), com os níveis de hoje. (OC-00013)",
        papeis: ["clinical_coordinator"],
      },
    ],
  },
  {
    versao: "0.490.0",
    data: "2026-11-21",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4026, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Asaas: o pagamento no cartão de débito",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A cobrança e a parcela pagas no débito passam a mostrar \"Pago no cartão de débito\", com a tarifa e o prazo do débito. O riSZon corrige na hora o split dessas cobranças, para a rede receber só o devido. Quando o Asaas não aceita a correção, o que foi a mais volta para a unidade como crédito na cobrança mensal seguinte, e aparece no Painel de repasses e no demonstrativo.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "aviso",
        texto:
          "Na Central, o item \"Débito desabilitado\" virou \"Cartão de débito conferido\": o Admin Master marca a escolha da unidade (desabilitado ou habilitado). O débito continua desabilitado no painel do Asaas até a prova de R$ 10,00.",
        papeis: ["finance_franchisor"],
      },
      {
        tipo: "correcao",
        texto:
          "O Painel de repasses da franquia voltou a mostrar os repasses: a tela dizia \"Não foi possível ler os repasses\". Em Cobranças, o \"A receber\" passa a mostrar o pago no débito como \"Cartão de débito\".",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.489.0",
    data: "2026-11-21",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4025, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Central: a conta Asaas da RisLife fica só com quem a cadastrou",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "A conta Asaas da RisLife (cadastro, carteira, conferências, levantamento, histórico e auditoria) passou a aparecer só para quem a cadastrou. Os demais Admin Master e o Financeiro da Franqueadora não a veem mais, e só quem a cadastrou liga ou muda o Empresarial pelo Asaas. As cobranças do Empresarial continuam visíveis como antes.",
        papeis: ["finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.488.0",
    data: "2026-11-21",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4024, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Asaas: a antecipação automática ligada vira alerta e não impede mais a unidade de cobrar",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Na Central, a antecipação automática ligada no Asaas deixou de tirar a unidade de \"Pronta para cobrar\". Agora ela aparece como alerta, explicando o que muda: a taxa da antecipação sai antes do split, e a diferença da taxa da rede vira conta a pagar da unidade.",
        papeis: [],
      },
    ],
  },
  {
    versao: "0.487.2",
    data: "2026-11-21",
    migracao: null,
    titulo: "Central: o cadastro da conta Asaas da RisLife",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Em Central › Rede › Conta e tarifas, o quadro \"Carteiras de repasse\" ganhou \"Abrir o cadastro da conta real da RisLife\". A conta da RisLife passa a ter a mesma tela das outras: a chave, o webhook, as marcas do débito e da chave mínima e o levantamento. É ela que o Empresarial usa para a implantação e o split da mensalidade.",
        papeis: [],
      },
    ],
  },
  {
    versao: "0.487.1",
    data: "2026-11-20",
    migracao: null,
    titulo: "Central: com a produção ligada, a conta Asaas da unidade nasce como conta real",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na Central, com a produção do Asaas ligada, \"Abrir o cadastro da conta\" cria a conta REAL da unidade e aceita a chave de produção. Antes, a conta nascia sempre de teste e recusava a chave real. Se a unidade já tem a conta de teste, a tela orienta: desativar a de teste e abrir o cadastro de novo.",
        papeis: [],
      },
    ],
  },
  {
    versao: "0.487.0",
    data: "2026-11-18",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4023, ASAAS_MIGRATION).
    migracao: null,
    titulo: "O Risarte Empresarial pelo Asaas: a cobrança sai com boleto e Pix, e a baixa vem sozinha",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Com o Empresarial ligado ao Asaas (Central › Rede › Empresarial), a cobrança gerada sai no Asaas na hora, com link, boleto e Pix: a mensalidade pela franqueadora, com a parte da RisLife indo direto para ela, e a implantação pela própria RisLife. A baixa vem sozinha quando a empresa paga.",
        papeis: ["finance_franchisor"],
        manual: "13g.21. O Risarte Empresarial pelo Asaas",
      },
      {
        tipo: "novidade",
        texto:
          "Na ficha da empresa, cada cobrança mostra se está no Asaas, quem emitiu, o link da fatura, o boleto, o Pix e o Relatório do mês (os titulares e dependentes do dia em que a mensalidade foi gerada, que a empresa abre pelo link da cobrança). Os botões \"Emitir no Asaas\" e \"Tentar de novo\" resolvem o que não saiu.",
        papeis: ["finance_franchisor"],
        manual: "13g.21. O Risarte Empresarial pelo Asaas",
      },
      {
        tipo: "aviso",
        texto:
          "Com a cobrança no Asaas, editar, cancelar ou excluir cancela lá primeiro, e \"Marcar pago\" vira \"Recebeu por fora\". A cobrança paga pelo Asaas só se desfaz pelo estorno, que sai pelo Asaas.",
        papeis: ["finance_franchisor"],
        manual: "13g.21. O Risarte Empresarial pelo Asaas",
      },
      {
        tipo: "novidade",
        texto:
          "No funil, com o Asaas ligado, o 1º pagamento é emitido pelo Asaas (\"Emitir a cobrança no Asaas\") e se registra sozinho quando a empresa paga.",
        papeis: ["commercial_consultant", "finance_franchisor"],
        manual: "13g.21. O Risarte Empresarial pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "Quem paga os dependentes por fora (outro pagador) agora tem e-mail e celular no cadastro do titular: é para lá que o Asaas manda a cobrança. A implantação passa a ser sempre 100% da RisLife.",
        papeis: ["finance_franchisor"],
        manual: "13g.21. O Risarte Empresarial pelo Asaas",
      },
    ],
  },
  {
    versao: "0.486.0",
    data: "2026-11-18",
    migracao: "0432",
    titulo: "Ortodontia: as mensalidades nascem no fechamento da venda e o tratamento começa com a 1ª paga",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No acordo ortodôntico, o Consultor escolhe o 1º vencimento. As mensalidades nascem no fechamento da venda, junto com o caso: a 1ª nessa data e as seguintes no dia de vencimento de cada mês. Nenhuma nasce vencida.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "A instalação do aparelho só é agendada depois de paga a 1ª mensalidade. O tratamento começa com o contrato assinado, a 1ª mensalidade paga e a instalação, e a data de início é a da instalação. A ficha do caso e a tela Atenção dizem o que falta para começar.",
        papeis: ["receptionist", "sdr", "unit_manager", "clinical_coordinator", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.485.0",
    data: "2026-11-18",
    migracao: "0431",
    titulo: "Contrato da ficha que fecha a venda, \"Faltou\" só depois do horário e ajustes da ortodontia",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O contrato mandado pela aba Documentos da ficha, com a negociação já aceita, também fecha a venda quando todos assinam. E quando um contrato já assinado não marcou a venda, o aviso \"Este documento já foi assinado por todos\" traz o botão \"Usar este pacote no fechamento\": o contrato fica marcado sem o paciente assinar de novo.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "Na agenda e no Atendimento, \"Faltou\" só aparece depois do horário do atendimento: antes dele o paciente ainda pode chegar.",
        papeis: ["receptionist", "sdr", "unit_manager", "dentist", "clinical_coordinator"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "correcao",
        texto:
          "Ortodontia: cancelar o agendamento de uma manutenção extra ou do controle da contenção cancela também essa manutenção. Antes ficava no cronograma uma manutenção \"prevista\" que ninguém tinha marcado.",
        papeis: ["receptionist", "unit_manager", "clinical_coordinator", "dentist"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "Ortodontia: a janela \"Dar alta\" lista os controles já agendados. Eles ficam na agenda, e quem dá a alta marca os que devem ser cancelados. Desfazer a baixa de uma mensalidade passa a pedir confirmação. O cartão do prontuário diz \"cobrança em atraso\", porque pode ser a contenção. E o motivo da regra comercial mostra o valor em reais (R$ 140,00).",
        papeis: ["unit_manager", "clinical_coordinator", "finance_franchisor", "commercial_consultant"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.484.0",
    data: "2026-11-18",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4022, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Antes do piloto do Asaas: prontidão, interruptor de produção, cópia e divergências",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Central › unidade › Conta e tarifas: o quadro \"Antes de ligar\" com três itens novos da prontidão: o débito desabilitado no painel do Asaas, a chave de produção com as permissões mínimas (o riSZon confere sozinho que ela não transfere dinheiro) e o levantamento do que já existe no Asaas da unidade.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "13g.20. Antes do piloto: prontidão, produção, cópia e divergências",
      },
      {
        tipo: "novidade",
        texto:
          "Central › Rede: o interruptor de produção do Asaas. Só o Admin Master liga, com o motivo, e só com a prontidão da rede completa (a confirmação do Asaas anexada, o saldo mínimo, as permissões de cobrança, o termo de privacidade e todas as migrações). Ligar não liga nenhuma unidade.",
        papeis: ["finance_franchisor"],
        manual: "13g.20. Antes do piloto: prontidão, produção, cópia e divergências",
      },
      {
        tipo: "novidade",
        texto:
          "Financeiro › Painel de cobranças › Divergências com o Asaas: toda noite o riSZon confere as cobranças com o Asaas (aos domingos, todas as em aberto) e mostra o que não bate, com o caminho para resolver. Nada é baixado sozinho, e cada divergência fecha sozinha quando o problema some.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.20. Antes do piloto: prontidão, produção, cópia e divergências",
      },
      {
        tipo: "novidade",
        texto:
          "Central › unidade: copiar o Comercial e o Financeiro (com a multa e os juros) de outra unidade, vendo os valores dos dois lados antes de gravar.",
        papeis: [],
        manual: "13g.20. Antes do piloto: prontidão, produção, cópia e divergências",
      },
      {
        tipo: "melhoria",
        texto:
          "Admin › Permissões: a tela não oferece mais marcas que o banco sempre recusa (por exemplo, \"Cobranças: cancelar\" para a Recepção). A Recepção continua cancelando o boleto pelo \"Recebeu no balcão\".",
        papeis: [],
        manual: "13g.20. Antes do piloto: prontidão, produção, cópia e divergências",
      },
    ],
  },
  {
    versao: "0.483.0",
    data: "2026-11-18",
    migracao: "0430",
    titulo: "O contrato e a baixa da ortodontia para a equipe da Franqueadora, sessões sem repetir e o lote depois da suspensão",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O Consultor e o Assistente Comercial que moram na Franqueadora passam a ver e usar o envio do contrato no Fechamento do cockpit e na ficha, nas unidades do acesso deles. Antes a tela dizia \"A situação da assinatura digital não aparece para a sua função\", embora o sistema permitisse.",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "correcao",
        texto:
          "O Financeiro da Franqueadora volta a abrir Ortodontia → Mensalidades e a dar baixa também com uma unidade escolhida no seletor. Antes era mandado para a tela Atenção, e a baixa era recusada.",
        papeis: ["finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "correcao",
        texto:
          "Ao abrir a ficha logo depois de fechar a venda, cada procedimento do plano podia ganhar duas sessões iguais, e a cópia segurava o repasse do dentista. Agora as sessões nascem uma vez só; as cópias que ficaram, sem uso, foram removidas, e o repasse que estava preso foi lançado.",
        papeis: ["receptionist", "dentist", "clinical_coordinator", "unit_manager"],
      },
      {
        tipo: "correcao",
        texto:
          "Ortodontia: depois de suspender e retomar o tratamento, o lote novo de mensalidades começa no mês da retomada (e esse mês é cobrado). Antes ele começava depois do lote que a suspensão tinha cancelado, e o paciente ficava meses sem mensalidade. A janela \"Emitir novas mensalidades\" passa a dizer em que mês o lote começa.",
        papeis: ["unit_manager", "clinical_coordinator", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.481.0",
    data: "2026-11-17",
    // Sem migração do CORE: as desta entrega são da integração Asaas (4018c, 4020a, 4021 e 4021a, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Cobrança mensal da rede, Conferência das taxas e estorno de parte pelo Asaas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cobrança da rede › Conferência das taxas: a conta de cada mês por unidade (devido = retido pelo split + a reter + faturado + dispensado + ainda a cobrar, com a diferença em R$ 0,00) e as divergências, conferidas toda noite: linha cobrada duas vezes ou de fora, pago ou caixa diferente, split a mais e conta a pagar desatualizada. Cada uma fecha sozinha quando o problema some; o Financeiro recebe um resumo por dia só quando aparece divergência nova.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.18. Cobrança mensal da rede",
      },
      {
        tipo: "novidade",
        texto:
          "O Financeiro da Franqueadora ou o Admin Master podem ignorar uma divergência, com o motivo. Se o valor mudar, ela reabre. As ignoradas ficam numa lista própria, com quem ignorou e quando.",
        papeis: ["finance_franchisor"],
        manual: "13g.18. Cobrança mensal da rede",
      },
      {
        tipo: "novidade",
        texto:
          "Cobrança da rede (Financeiro › Rede): todo mês, a prévia das taxas da rede que não passaram pelo split (as fixas e o \"a cobrar\"), linha a linha. A unidade confere ou contesta dentro do prazo; sem contestação, a cobrança segue para a aprovação do Financeiro da Franqueadora e sai pelo Asaas (boleto com Pix), com a unidade como pagadora. O pagamento dá a baixa nas contas de taxa sozinho.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "13g.18. Cobrança mensal da rede",
      },
      {
        tipo: "novidade",
        texto:
          "Saldo anterior: as taxas da rede em aberto antes do primeiro mês da cobrança mensal aparecem em separado, e o Financeiro decide, por unidade e com o motivo, incluir, parcelar ou dispensar.",
        papeis: ["finance_franchisor"],
        manual: "13g.18. Cobrança mensal da rede",
      },
      {
        tipo: "aviso",
        texto:
          "A configuração (Central › Rede › Taxas da franquia, quadro \"Cobrança mensal às unidades\") nasce em branco: multa, juros, vencimento, período, prazo da prévia, o mês incompleto, o e-mail financeiro e o primeiro mês de cada unidade. Sem ela, nada é emitido. A multa e os juros da cobrança à unidade saíram do quadro do split e foram para lá.",
        papeis: ["finance_franchisor"],
        manual: "13g.18. Cobrança mensal da rede",
      },
      {
        tipo: "correcao",
        texto:
          "Nas mensalidades do PPR+ e da Ortodontia pagas pelo Asaas, o aviso \"Split: repasse acima do devido\" disparava mesmo com o repasse certo, e a marca ficava no Painel de repasses. Agora a conferência espera as taxas da mensalidade, a marca se corrige sozinha, e o aviso só sai acima da tolerância da Central (R$ 0,10). O dinheiro sempre esteve certo.",
        papeis: ["finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "Um vencimento só: com a cobrança mensal ligada na unidade, as taxas vencem no dia da cobrança mensal. A conta de taxa cancelada à mão não volta sozinha (nem pelo \"Gerar taxas fixas do mês\"). A Conferência das taxas mostra a taxa fixa prevista do mês que ainda não fechou.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.18. Cobrança mensal da rede",
      },
      {
        tipo: "novidade",
        texto:
          "Estornar parte: na ficha (cobrança paga pelo Asaas ou o cartão parcelado), o estorno com valor, sempre com motivo. No parcelado, a tela mostra antes como o Asaas deve repartir (as parcelas inteiras primeiro e a parte da seguinte); depois do pedido, o riSZon grava o que o Asaas fez e avisa quem pediu e o Financeiro se for diferente.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "13g.19. Estorno de parte (cartão e Pix)",
      },
      {
        tipo: "novidade",
        texto:
          "Estorno de cartão com confirmação reforçada: o valor, o paciente, a repartição e o aviso de que no cartão o estorno sai na hora e não pode ser desfeito. Acima do valor definido na Central (em branco = todos), quem pede não confirma sozinho: o Gerente ou o franqueado confirma antes de ir ao Asaas.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "13g.19. Estorno de parte (cartão e Pix)",
      },
      {
        tipo: "novidade",
        texto:
          "Parcela estornada inteira fica \"Estornada\": a baixa é desfeita e ela não volta a ser cobrada sozinha. Só o Gerente reabre, com motivo. No distrato, a devolução pode sair como estorno pelo Asaas, escolhendo a cobrança. A taxa da rede continua devida.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "13g.19. Estorno de parte (cartão e Pix)",
      },
      {
        tipo: "correcao",
        texto:
          "Mensalidade do PPR+ e da Ortodontia paga pelo Asaas com split: a taxa da rede retida passa a entrar no razão (a despesa na unidade e a receita na franqueadora), qualquer que seja a ordem dos avisos do Asaas; se o Asaas repassar menos, a diferença fica \"a cobrar\".",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "Repasses da franquia: as mensalidades do PPR+ e da Ortodontia entram no recebido, no devido, no liquidado e no \"a receber\"; as pagas fora do Asaas aparecem como \"Mensalidade (fora do Asaas)\".",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.8. Repasses da franquia",
      },
      {
        tipo: "novidade",
        texto:
          "Conferência das taxas: a divergência \"Sem lançamento no razão\" (taxa retida, conta de taxa ou pagamento sem o lançamento do mesmo valor), em toda unidade com conta Asaas ou com a cobrança mensal ligada.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.18. Cobrança mensal da rede",
      },
    ],
  },
  {
    versao: "0.480.0",
    data: "2026-11-17",
    migracao: "0427",
    titulo: "Tarefa parada volta a avisar e os indicadores do fim do tratamento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Tarefa do fim do tratamento parada (a decisão, a reavaliação sem horário, o contato, o abandono) volta a avisar quem responde e o Gerente depois de 3 dias úteis da unidade. Os dias úteis pulam o fim de semana e os feriados nacionais, estaduais e da cidade, menos os feriados em que a unidade decidiu atender. O prazo fica em Prazos.",
        papeis: ["unit_manager", "clinical_coordinator", "receptionist", "dentist"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "No Meu dia, dois quadros novos: os clientes satisfeitos (nota 9 ou 10 no contato do fim do tratamento) e as suas notas técnicas do controle de qualidade (Excelente a Refazer), no período escolhido.",
        papeis: ["dentist"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "novidade",
        texto:
          "Quatro indicadores novos para as Metas: taxa de refação, clientes satisfeitos, decisões do fim em até 3 dias úteis e clientes sem próximo passo.",
        papeis: ["unit_manager", "franchisor_staff"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.478.0",
    data: "2026-11-17",
    migracao: null,
    titulo: "Venda direta: o caixa também pela Agenda e pelo Comercial; desmarcar o termo pede motivo",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na Agenda, os detalhes do agendamento têm o botão Vender (venda direta): abre o caixa com aquele atendimento já escolhido.",
        papeis: ["receptionist", "unit_manager"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "melhoria",
        texto:
          "Em Comercial → Venda direta, cada venda em aberto tem Abrir no caixa: o fechamento (termo pela ZapSign, pagamento) é feito na mesma janela.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "aviso",
        texto:
          "Desmarcar o termo assinado de uma venda direta é só do Gerente e pede o motivo, que fica registrado na Auditoria.",
        papeis: ["unit_manager"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.477.0",
    data: "2026-11-17",
    migracao: "0426",
    titulo: "O cancelamento passa pelo Coordenador e decide a fase na efetivação",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Para onde o cliente vai é decidido na hora de efetivar o cancelamento, pela mesma regra do fim do tratamento: se sobra outro tratamento (outra venda, venda direta, ortodontia ou complemento), ele fica na Fase 5; se não sobra, o Gerente escolhe Reavaliação ou Acompanhamento (retorno sugerido de 6 meses). Nenhum cliente fica mais esquecido na Fase 5 depois de um cancelamento.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Com procedimento começado e não terminado, o termo de cancelamento só é assinado depois que o Coordenador registra os riscos clínicos informados ao cliente (o texto, o meio e a data). O registro sai impresso no termo.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "O cancelamento efetivado chama o Coordenador: avaliar o que foi feito (Reavaliação) ou contatar o cliente (Acompanhamento). O plano cancelado passa a aparecer como \"Cancelado\".",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.476.0",
    data: "2026-11-17",
    migracao: "0425",
    titulo: "Agenda: o tipo \"Manutenção ortodôntica\" e os dois atendimentos seguidos no mesmo dia",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Novo tipo de agendamento \"Manutenção ortodôntica\", oferecido só para quem tem caso ortodôntico em tratamento ou em acompanhamento. É o único que entra no cronograma do caso: sessão de tratamento e retorno não viram mais manutenção, mesmo com o ortodontista. Outro dentista ou o Coordenador também pode fazer a manutenção, e o repasse vai para quem fez. Os botões \"Agendar\" da ortodontia já abrem com esse tipo.",
        papeis: ["receptionist", "dentist", "clinical_coordinator", "unit_manager", "sdr"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "Para quem faz outro tratamento junto com a ortodontia, a agenda sugere os dois atendimentos no mesmo dia, um logo depois do outro: ao salvar a sessão do plano numa semana com manutenção prevista, a janela já prepara a manutenção em seguida (e o contrário, com sessão do plano a agendar). E pergunta se não é manutenção quando alguém escolhe sessão ou retorno com o ortodontista do caso.",
        papeis: ["receptionist", "sdr", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.475.0",
    data: "2026-11-17",
    migracao: "0424",
    titulo: "Venda direta: Atender agora (encaixe) e a sala escolhida ao chamar",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cliente sem atendimento hoje: no caixa da venda direta, Atender agora cria um ENCAIXE na hora (Avaliação ou Urgência), com o profissional e a duração, por cima da agenda. Ele já fica escolhido na venda.",
        papeis: ["receptionist", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "Ao chamar um atendimento presencial sem sala marcada (como o encaixe), quem atende escolhe a sala antes — numa janela com as salas da unidade; as que têm alguém em atendimento ficam bloqueadas.",
        papeis: ["dentist", "clinical_coordinator", "unit_manager", "receptionist"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "aviso",
        texto:
          "O encaixe agora pode ser Avaliação também (antes, só Urgência e Emergência passavam por cima da agenda). Cadastro incompleto continua sem agendar: o caixa mostra o que falta e o atalho para completar.",
        papeis: ["receptionist", "sdr", "unit_manager"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.474.0",
    data: "2026-11-17",
    migracao: "0423",
    titulo: "Abandono de tratamento e a lista de clientes sem próximo passo",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cliente com sessão pendente e nada agendado há 30 dias vira tarefa da Recepção: reagendar. Agendar a próxima sessão encerra a tarefa sozinha. Depois de 3 tentativas registradas, ou se o cliente disser que não quer marcar, a tarefa passa ao Coordenador.",
        papeis: ["receptionist"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "novidade",
        texto:
          "O Coordenador contata o cliente e, se ele não voltar, faz o registro de abandono com os riscos clínicos informados (o texto, o meio e a data). O registro fica no prontuário e não muda a venda.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "Com o abandono registrado, o Gerente decide: Acompanhamento (Fase 7) com retorno, com as sessões abertas para a volta, ou o cancelamento formal. A tarefa só termina quando o termo é aberto.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Nova lista \"Clientes sem próximo passo\" (botão na Jornada): quem está na Fase 5 ou 6 sem horário marcado e sem tarefa aberta, com o motivo e os dias parado. Dá para abrir a ficha ou começar o contato ali mesmo. Os dois prazos (30 dias) ficam em Prazos.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.473.0",
    data: "2026-11-17",
    migracao: "0422",
    titulo: "Fim do tratamento: uma decisão por cliente, com as considerações e o horário do Coordenador",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O cliente que terminou mais de uma coisa (o plano e uma venda direta, por exemplo) recebia uma decisão \"necessita de reavaliação?\" para cada uma. Agora é uma decisão só, que diz tudo o que terminou; o que terminar depois entra nela. As decisões repetidas que já existiam foram juntadas na mais prudente.",
        papeis: ["dentist", "clinical_coordinator", "receptionist"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "correcao",
        texto:
          "Uma venda direta ainda em aberto (sem termo assinado ou pagamento confirmado) não abre mais a decisão do fim do tratamento: ela espera a venda ser fechada.",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "correcao",
        texto:
          "Concluindo o atendimento pela ficha, a janela da decisão também abre — e abre de novo sempre que quem precisa responder entra na ficha.",
        papeis: ["dentist"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "novidade",
        texto:
          "No Sim e no Não sei, quem executou escreve as considerações para o Coordenador: o que olhar com mais atenção na reavaliação. Elas aparecem na ficha.",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "novidade",
        texto:
          "Se o cliente já tem horário com o Coordenador, a janela mostra a data e quantos dias faltam, e a reavaliação fica nesse horário (a Recepção não marca outro). Com mais de 30 dias, dá para manter ou pedir uma reavaliação mais próxima — também pelo Coordenador, na ficha.",
        papeis: ["dentist", "clinical_coordinator", "receptionist"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.472.1",
    data: "2026-11-17",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4018b, só o banco).
    migracao: null,
    titulo: "Taxas da rede: o acordo vai para a unidade certa; a conta cancelada não volta",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Taxas da rede: entrando pela franqueadora, o acordo de uma unidade era gravado na clínica da franqueadora, embora a caixa mostrasse a unidade. Agora a tela abre e grava na unidade que a caixa mostra.",
        papeis: ["finance_franchisor"],
      },
      {
        tipo: "correcao",
        texto:
          "A conta de taxa da rede cancelada à mão não volta mais sozinha (nem pelo \"Gerar taxas fixas do mês\", nem por um recebimento do mês). Só a conta que a própria apuração cancelou por falta de valor é refeita.",
        papeis: ["finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.472.0",
    data: "2026-11-17",
    // Sem migração: usa as cobranças do Asaas que já existiam (4005/4012).
    migracao: null,
    titulo: "Venda direta: o Pix na própria janela",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na venda direta pelo Asaas, depois do termo assinado, a caixa Pagamento mostra o QR do Pix para o cliente apontar o celular, com Copiar Pix e Enviar por WhatsApp. No boleto e no cartão, Abrir o link para pagar.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "melhoria",
        texto:
          "A janela confere sozinha: a cobrança aparece assim que nasce no Asaas e, quando o cliente paga, a venda fica concluída sem recarregar.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "Venda concluída: Enviar comprovante por WhatsApp, com a unidade, os procedimentos, o total, como pagou, a data e o código da venda.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.471.0",
    data: "2026-11-17",
    migracao: "0421",
    titulo: "Controle de qualidade em cinco níveis e a satisfação do cliente no fim do tratamento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No controle de qualidade, o Coordenador avalia cada procedimento em cinco níveis: Excelente, Bom e Aceitável aprovam; Revisar e Refazer pedem nova sessão, com o motivo escrito. O Excelente também chega a quem executou. As avaliações antigas passaram a aparecer como Bom, Revisar e Refazer.",
        papeis: ["clinical_coordinator", "dentist"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "melhoria",
        texto:
          "O controle de qualidade aparece para cada plano que terminou e espera a reavaliação, também com o cliente ainda em tratamento (por exemplo, terminou o implante e a ortodontia continua). Para ortodontia e venda direta, o Coordenador registra um nível só, na ficha. Com tudo aprovado, a tarefa da reavaliação some sozinha.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "No contato com o cliente, o Coordenador registra a satisfação (0 a 10) e se o cliente tem queixa. Com queixa, o próximo passo é sempre chamar para revisar.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "aviso",
        texto:
          "Concluir a reavaliação agora pede a data do retorno (em branco, daqui a 6 meses) e só funciona com o controle de qualidade feito e nada para revisar ou refazer. A Recepção é avisada para agendar o retorno.",
        papeis: ["clinical_coordinator", "receptionist"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.470.0",
    data: "2026-11-17",
    migracao: "0420",
    titulo: "Fim do tratamento: instalar o aparelho não pergunta mais sobre reavaliação",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Concluir a sessão de instalação do aparelho ortodôntico não abre mais a pergunta \"necessita de reavaliação?\". Para a ortodontia, ela aparece na entrega das contenções. Num plano com instalação e outros procedimentos, a pergunta aparece quando os outros terminam.",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "Fluxo 2c — O fim do tratamento",
      },
    ],
  },
  {
    versao: "0.469.0",
    data: "2026-11-17",
    migracao: "0417",
    titulo: "Ortodontia: sessão de outro plano não vira manutenção; concluir a instalação inicia o caso",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Uma sessão de plano (restauração, limpeza, radiografia, inclusive de um plano complementar) agendada com o ortodontista do caso não vira mais manutenção ortodôntica, e a instalação deixou de pagar dois repasses: paga só o do procedimento do plano.",
        papeis: ["receptionist", "dentist", "clinical_coordinator", "unit_manager", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "Concluir a sessão de instalação do aparelho inicia o caso ortodôntico sozinho, na data da instalação, com o cronograma e o lote de mensalidades; quem fez a instalação vira o ortodontista responsável se o caso ainda não tinha um. Agendar não define mais o ortodontista.",
        papeis: ["receptionist", "dentist", "clinical_coordinator", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.468.0",
    data: "2026-11-17",
    migracao: "0419",
    titulo: "Equipe e coberturas: a Franqueadora acompanha quem cobre quem",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Novo painel \"Equipe e coberturas\" (em Risartanos e no Painel da rede): por unidade, quantas coberturas há agora, quanto da equipe está em acúmulo, os dias-pessoa de cobertura no mês, a função feita só por apoio (sem titular), coberturas emendadas, acúmulos fixos sem revisão e os motivos. Por pessoa, o tempo no sistema antes e durante a cobertura e os dias com acesso fora do horário. A Franqueadora vê a rede; o Gerente e o Franqueado, a própria unidade.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff", "finance_franchisor"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "novidade",
        texto:
          "O sino avisa (aba Equipe e coberturas) quando uma função fica mais de 30 dias sem titular, uma cobertura emendada passa de 60 dias, a revisão de um acúmulo fixo vence, a unidade passa do limite de coberturas ou de pessoas em acúmulo, ou alguém mostra sinal de sobrecarga. Cada aviso sai uma vez por fato.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.467.0",
    data: "2026-11-17",
    migracao: "0418",
    titulo: "Fim do tratamento: a pergunta da reavaliação volta a aparecer, e o Coordenador cuida do cliente até o fim",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Ao concluir a última sessão de um plano (o plano original, um complemento, uma venda direta ou a entrega da contenção na ortodontia), abre para quem executou a pergunta \"Este cliente necessita de consulta de reavaliação com o Coordenador Clínico?\". Ela não fecha sem resposta e fica na ficha e no sino até ser respondida. Antes ela nunca aparecia: o cliente terminava o tratamento e ficava parado no Início de Tratamento.",
        papeis: ["dentist", "clinical_coordinator", "unit_manager"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "novidade",
        texto:
          "Respondeu \"Não\"? O Coordenador recebe a tarefa de ligar ou mandar mensagem para o cliente e registrar como foi: chamar para revisar, aguardar o retorno (com a data sugerida para 6 meses) ou novo planejamento. Sem falar com o cliente, cada tentativa fica registrada; depois de 3, dá para encerrar sem contato. O Coordenador também pode mudar a resposta de quem executou enquanto nada aconteceu.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "melhoria",
        texto:
          "O cliente só sai do Início de Tratamento quando não sobra nada: nenhuma sessão por fazer, nenhum plano complementar em andamento e nenhuma ortodontia em andamento. Se sobra, a reavaliação acontece sem mudar a fase, e a agenda passou a oferecer Reavaliação para quem está em tratamento. A situação do plano passa sozinha para Em tratamento e Concluído.",
        papeis: "todos",
        manual: "Fluxo 2c — O fim do tratamento",
      },
      {
        tipo: "aviso",
        texto:
          "A urgência não leva mais o cliente novo direto para o Início de Tratamento. Ao concluir o atendimento, a Recepção recebe \"Agendar a avaliação completa\", que some quando a avaliação é agendada.",
        papeis: ["receptionist", "clinical_coordinator", "dentist"],
        manual: "Fluxo 2b — Quem move o cliente de fase (e quando)",
      },
      {
        tipo: "novidade",
        texto:
          "O Admin Master pode marcar, no cartão do procedimento, \"Reavaliação presencial obrigatória no fim do plano\" (prótese, implante, reabilitação...). Com ele no plano, a reavaliação já fica pedida e a pergunta não aparece. E o status \"Tratamento Finalizado\" à mão ficou só para o Admin Master: o sistema marca sozinho.",
        papeis: "todos",
        manual: "Fluxo 2c — O fim do tratamento",
      },
    ],
  },
  {
    versao: "0.465.0",
    data: "2026-11-16",
    migracao: "0415",
    titulo: "Venda direta: o termo pela assinatura digital",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A venda direta agora tem termo: ao finalizar, o termo vai para a ZapSign. O cliente assina no aparelho do balcão (Assinar agora) ou pelo WhatsApp, e a caixa Termo fica verde sozinha quando ele assina.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "Sem internet ou sem celular: Assinado em papel — anexe a foto ou o PDF do termo assinado. Sem o arquivo, o termo não é marcado.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "aviso",
        texto:
          "O termo da venda direta não se marca mais à mão: só pela ZapSign ou com o papel anexado. Cancelar a venda cancela também o termo aberto na ZapSign.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.464.0",
    data: "2026-11-16",
    migracao: null,
    titulo: "Funções de apoio: cobrir um colega em outra função",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na ficha do Risartano, aba Acesso, o Admin pode dar uma função de apoio a quem já trabalha na unidade: cobertura temporária (com início e fim, até 90 dias) ou acúmulo fixo, sempre com motivo. A pessoa soma o que as funções podem fazer, vê no Início \"Você está cobrindo…\" e recebe avisos no começo, 2 dias antes do fim e no fim. A temporária termina sozinha.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "melhoria",
        texto:
          "No bloco \"Sistema real em cada unidade\" da ficha, quem tem duas funções na unidade aparece com uma linha por função, e liberar ou retirar a liberação vale só para aquela função.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.463.0",
    data: "2026-11-16",
    // Sem migração: o caixa usa as mesmas regras e funções do banco de antes.
    migracao: null,
    titulo: "Venda direta: o caixa em uma janela só",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A venda direta agora começa e termina na mesma janela: o que vende, como paga, assinar e receber. Não é mais preciso lançar no prontuário e ir fechar na aba Sessões & Procedimentos.",
        papeis: ["receptionist", "unit_manager", "sdr", "clinical_coordinator"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "novidade",
        texto:
          "Na tela Atendimento, cada paciente ganhou o botão Vender (o atendimento já vem escolhido) e apareceu a fila Para receber, com as vendas diretas em aberto da unidade e o botão Continuar.",
        papeis: ["receptionist", "unit_manager", "sdr", "clinical_coordinator"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "melhoria",
        texto:
          "No caixa, o Pix já vem marcado e trocar de meio é um clique; as parcelas aparecem com o valor de cada uma e só o que a regra da unidade permite. Desconto e ajuste de parcelas ficam atrás de um link. Em dinheiro, o botão Recebi R$ … dá a baixa e conclui a venda de uma vez.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
      {
        tipo: "correcao",
        texto:
          "A venda direta aberta pelo prontuário oferecia os meios de pagamento antigos e podia aparecer sem os procedimentos. Agora mostra os meios certos (Pix, cartão e boleto pelo Asaas, dinheiro, permuta) e sempre os procedimentos da venda.",
        papeis: ["receptionist", "unit_manager", "sdr"],
        manual: "6.1a. Venda direta: o caixa da recepção",
      },
    ],
  },
  {
    versao: "0.462.0",
    data: "2026-11-16",
    migracao: "0414",
    titulo: "Funções de apoio: as coberturas no sistema",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "O sistema passou a guardar as funções de apoio (cobertura de um colega ausente ou acúmulo fixo), com motivo, datas, limites e fim automático. Ainda não há botão: o Admin passa a dar a função de apoio na ficha do Risartano na próxima entrega.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.461.0",
    data: "2026-11-16",
    migracao: "0413",
    titulo: "Preparação para mais de uma função na mesma unidade",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O sistema real passa a abrir e fechar por função dentro da unidade: quem tiver duas funções numa unidade e for certificado em uma delas trabalha nela, mesmo que a outra ainda esteja esperando a missão. E o mesmo aviso do sino não chega mais duas vezes para a mesma pessoa.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Esta é a primeira parte das funções de apoio (cobertura de um colega ausente). Por enquanto nada muda no dia a dia: cada pessoa continua com uma função por unidade até a próxima entrega.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.460.0",
    data: "2026-11-16",
    // Sem migração do CORE: a desta entrega é do Empresarial (1048, EMPRESARIAL_MIGRATION).
    migracao: null,
    titulo: "Permissões explicadas e as permissões do Empresarial",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Em Administração → Permissões, cada permissão agora diz o que é, o que a pessoa passa a ver e fazer se estiver LIBERADA e o que some ou é recusado se estiver BLOQUEADA — escrito a partir do que o sistema faz de verdade.",
        papeis: [],
        manual: "13b. Para o Admin Master: alterar permissões",
      },
      {
        tipo: "novidade",
        texto:
          "O Empresarial ganhou o grupo “Ações — Empresarial” em Permissões: Gerir o programa (todas as empresas), Trabalhar na própria carteira, Cobranças das empresas, Cadastrar titulares e dependentes e Configurações do programa. Nascem com quem já podia; o que você mudar vale na tela e no banco.",
        papeis: [],
        manual: "13b. Para o Admin Master: alterar permissões",
      },
    ],
  },
  {
    versao: "0.459.1",
    data: "2026-11-16",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4020, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Distrato com checklist; correções da renegociação e o aviso das assinaturas antigas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O cancelamento do tratamento vira o DISTRATO: antes de efetivar, o Gerente conclui uma checklist de 8 itens (pendências, feitos × pagos, multa, acordos, cobranças no Asaas, devolução, taxa da rede e pontos) e colhe o termo assinado. Antes disso, nada é cancelado, nem no Asaas.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.17. Distrato com checklist",
      },
      {
        tipo: "novidade",
        texto:
          "Nada é distratado sozinho: o pedido de distrato registrado na ficha e o contrato em atraso há 60 dias (configurável na Central) avisam o Gerente, a cada 7 dias, e ele abre o distrato ou mantém o contrato, com o motivo. O distrato aberto há mais de 30 dias avisa também o Financeiro da Franqueadora.",
        papeis: ["unit_manager", "receptionist", "finance_franchisor"],
        manual: "13g.17. Distrato com checklist",
      },
      {
        tipo: "melhoria",
        texto:
          "O acordo de renegociação que junta várias vendas: no distrato de uma delas, as parcelas abertas do acordo são reduzidas na proporção daquela venda (o termo mostra antes e depois), e o pago no acordo entra no acerto na mesma proporção. A venda direta com algo pago passa pelo distrato, sem multa, e as sessões feitas continuam feitas.",
        papeis: ["unit_manager", "receptionist"],
        manual: "13g.17. Distrato com checklist",
      },
      {
        tipo: "melhoria",
        texto:
          "A devolução do distrato por Pix da conta da unidade: o Gerente pede com o termo assinado anexado e o Financeiro da Franqueadora ou o Admin Master autorizam. Em Financeiro › Cobranças automáticas, o Financeiro vê todas as devoluções, dos dois tipos. A taxa da rede continua devida.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.17. Distrato com checklist",
      },
      {
        tipo: "melhoria",
        texto:
          "Na tela de ligar as mensalidades pelo Asaas, o aviso: antes de ligar, cancele no painel do Asaas as assinaturas antigas dos clientes que entram, para ninguém receber duas cobranças do mesmo mês. A marca passa a ser \"Avisei os clientes e cancelei as assinaturas antigas.\"",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
      {
        tipo: "correcao",
        texto:
          "Renegociação: o 1º vencimento novo passa a vir uma semana à frente (vinha com a data de hoje, que o sistema recusa). O \"Anexar termo assinado\" já tinha voltado a funcionar em 16/11 (a correção das regras de acesso, rodada na produção).",
        papeis: ["unit_manager", "receptionist", "finance_franchisor"],
        manual: "13g.14. Renegociação assinada pela ZapSign",
      },
    ],
  },
  {
    versao: "0.459.0",
    data: "2026-11-16",
    migracao: "0412",
    titulo: "Certificação: aproveitar as tarefas de outra certificação",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Ao abrir uma turma de novatos, quem já é certificado em outra função aparece com as tarefas em comum, e o Admin escolhe para cada pessoa: missão completa ou só as tarefas diferentes. A tarefa só é aproveitada quando a outra certificação exigiu pelo menos o mesmo número. Na missão da pessoa, ela já aparece cumprida, com \"Aproveitada da certificação de …\".",
        papeis: "todos",
        manual: "⚠️ A missão só começa quando você aceita",
      },
    ],
  },
  {
    versao: "0.458.0",
    data: "2026-11-16",
    migracao: "0411",
    titulo: "Concluir atendimento de mês já fechado",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Atendimento: concluir um atendimento de um mês já fechado no Financeiro dava \"Não foi possível atualizar o atendimento\". Agora conclui: o kit de material é baixado no dia de hoje (com a data original no motivo), e a apresentação comercial não consome mais o kit. (OC-00181)",
        papeis: "todos",
        manual: "6.4. Dentista (executor)",
      },
    ],
  },
  {
    versao: "0.457.0",
    data: "2026-11-16",
    migracao: "0411",
    titulo: "Certificação: quem saiu não segura a unidade, e turma nova não trava",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quem é desligado da equipe, ou deixa a função na unidade, passa a ser dispensado sozinho da turma de certificação aberta, e a unidade para de esperar por essa pessoa. No Acompanhamento da certificação, o Admin ganhou o botão Dispensar, com motivo, para licença e afastamento.",
        papeis: [],
        manual: "⚠️ A missão só começa quando você aceita",
      },
      {
        tipo: "correcao",
        texto:
          "Dá para abrir uma turma nova numa unidade que já tem turma aberta, inclusive para uma pessoa só. Quem já está numa turma aberta na mesma função aparece como \"já na turma\" e não é convocado de novo.",
        papeis: [],
        manual: "⚠️ A missão só começa quando você aceita",
      },
    ],
  },
  {
    versao: "0.456.3",
    data: "2026-11-16",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4018, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Mensalidades do PPR+ e da Ortodontia pelo Asaas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "As mensalidades do PPR+ e da Ortodontia em boleto, Pix ou cartão pelo link passam a ir ao Asaas sozinhas, 15 dias antes do vencimento, e a baixa vem pelo aviso do Asaas. A unidade liga em Financeiro › Cobranças automáticas, a partir de uma data, depois de ver quantos clientes entram e marcar \"Avisei os clientes\". Quem paga por recorrência continua como hoje até a próxima fase.",
        papeis: ["unit_manager", "receptionist", "finance_franchisor"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
      {
        tipo: "novidade",
        texto:
          "PPR+: a adesão aceita boleto e Pix; a 1ª mensalidade nasce na assinatura e o pagamento ativa a adesão; a suspensão aos 30 dias roda sozinha, e aos 90 o Gerente decide (cancelar ou manter suspensa). Ortodontia: o desconto de pontualidade vai no boleto até o vencimento.",
        papeis: ["unit_manager", "receptionist"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "A mensalidade vencida passa a contar no selo \"Em atraso\", pela mesma regra de dias úteis. Cancelar a adesão do PPR+ passa a cancelar as mensalidades dos meses que ainda não venceram.",
        papeis: ["unit_manager", "receptionist"],
        manual: "13g.16. Mensalidades do PPR+ e da Ortodontia pelo Asaas",
      },
    ],
  },
  {
    versao: "0.456.2",
    data: "2026-11-15",
    migracao: null,
    titulo: "Planilha-modelo das Dívidas: o protesto aparece sozinho",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Na planilha-modelo do Levantamento de Dívidas, marcar \"Protestada? = Sim\" na aba Dívidas faz a dívida aparecer sozinha na aba Protestos, com devedor, credor, cartório, custas e o nº da dívida já preenchidos e travados. Lá só se completa o que é do protesto: quantidade, valor, protocolo, data, carta de anuência e observações.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "melhoria",
        texto:
          "A planilha-modelo abre na aba Como preencher, com o passo a passo, cada coluna explicada (o que colocar, se é obrigatória e um exemplo) e os cuidados que evitam erro. O nº da dívida se preenche sozinho, e o título de cada coluna mostra a explicação ao passar o mouse.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "correcao",
        texto:
          "Na importação, a dívida marcada como protestada que também tem a sua linha na aba Protestos entra com um protesto só (o da aba Protestos), e não dois.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.456.1",
    data: "2026-11-15",
    migracao: null,
    titulo: "Painel das Dívidas: números clicáveis e em blocos",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No Painel do Levantamento de Dívidas, todo número abre a lista do que o forma: clique no Total devido, nas Inadimplentes, na Economia potencial, num CNPJ com restrição… e aparecem as dívidas (ou os acordos) que somam aquele valor, com o total e o link para cada uma.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "melhoria",
        texto:
          "Os números do Painel ficaram em três blocos, cada um com a sua cor: quanto se deve (o total em destaque, com a barra do que tem e do que não tem proposta), o que pede atenção (atraso, inadimplência, negativação, protesto, ação judicial) e o que já foi resolvido ou está em acordo.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.456.0",
    data: "2026-11-15",
    migracao: "0410",
    titulo: "Levantamento de Dívidas: avisos e simulador de quitação",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Simulador de quitação: marque dívidas na lista e veja quanto custa quitar o conjunto (proposta ou devido, mais custas), a economia e a ordem sugerida para cada CNPJ (prioridade, restrição, maior desconto, proposta que vence antes). Com o valor disponível — ou o caixa projetado dos próximos 30 dias — ele mostra o que cabe. Só um cenário: nada é gravado.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Novos avisos das dívidas no sino (categoria Dívidas da rede): proposta vencendo, parcela do acordo vencendo, dívida que vira inadimplente em breve, encerramento parado, baixa da negativação não confirmada e próxima ação vencida. Novo protesto ou nova ação judicial avisa também o Admin Master.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.455.1",
    data: "2026-11-15",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4017a, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Cancelar venda com acordo de renegociação",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quando o cancelamento da venda é recusado por um acordo de renegociação, a tela mostra os acordos e o caminho: o acordo que ainda não vale pode ser cancelado ali mesmo; o assinado, só desta venda, pede a exceção ao Financeiro da Franqueadora (o Gerente ou o Admin Master pede; quem pediu não autoriza).",
        papeis: ["unit_manager", "finance_franchisor", "receptionist"],
        manual: "13g.15. Cancelar venda com acordo de renegociação",
      },
      {
        tipo: "novidade",
        texto:
          "Com a exceção autorizada (vale 7 dias, uma vez), o termo de cancelamento conta o que o cliente já pagou no acordo, e as parcelas abertas do acordo são canceladas junto. Os pedidos ficam em Financeiro › Cobranças automáticas.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.15. Cancelar venda com acordo de renegociação",
      },
    ],
  },
  {
    versao: "0.455.0",
    data: "2026-11-15",
    migracao: "0409",
    titulo: "Levantamento de Dívidas: saúde financeira, exportação e cenário",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Saúde financeira no Painel do Levantamento de Dívidas: para cada CNPJ e para a rede, quantos meses de receita a dívida representa, quanto das parcelas de acordo do mês pesa na receita e o custo financeiro (juros, multas e encargos) dos últimos 3 meses — pela DRE de cada CNPJ; sem receita lançada aparece \"sem dados\".",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Exportar a lista de dívidas em PDF e Planilha, exatamente como está na tela (os mesmos filtros, a mesma ordem e os mesmos totais).",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "\"E se eu pagar à vista?\": em cada proposta ativa, o caixa da unidade devedora nos próximos 90 dias, sem pagar e pagando — o menor saldo, o saldo no fim e o gráfico. É só um cenário: nada é gravado e o Fluxo de caixa não muda.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Card \"Dívidas da unidade\" no Painel do Financeiro da unidade, só com números. Nasce desligado: o Admin liga em Permissões para o Gerente ou o Franqueado, e cada um vê só a própria unidade.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.454.1",
    data: "2026-11-15",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4017, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Renegociação assinada pela ZapSign",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A renegociação agora vale só depois que o cliente assina o termo pela ZapSign. Salvar não muda nada nas parcelas de hoje: os boletos atuais continuam valendo até a assinatura. Assinado, os boletos antigos são cancelados e as parcelas novas nascem com cobrança automática.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.14. Renegociação assinada pela ZapSign",
      },
      {
        tipo: "novidade",
        texto:
          "O termo tem prazo de até 5 dias, nunca depois do primeiro vencimento novo. Vencido, o acordo expira sozinho; pagamento numa parcela antiga antes de assinar cancela o acordo, com aviso para refazer. Cobrança emitida fora do riSZon precisa da confirmação do Gerente de que foi cancelada no painel do Asaas.",
        papeis: ["unit_manager", "finance_franchisor", "receptionist"],
        manual: "13g.14. Renegociação assinada pela ZapSign",
      },
      {
        tipo: "melhoria",
        texto:
          "Na renegociação, os meios são os da venda direta nova (Pix, boleto, cartão, cartão parcelado pelo Asaas, dinheiro e permuta), e o desconto mostra o que abate: juros, multa, benefício e principal. Só entra parcela de venda fechada.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.14. Renegociação assinada pela ZapSign",
      },
    ],
  },
  {
    versao: "0.454.0",
    data: "2026-11-15",
    migracao: null,
    titulo: "Levantamento de Dívidas: o Painel",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O Levantamento de Dívidas abre no Painel: total devido (com o contestado e o judicial à parte), estimado e custo total para regularizar, economia potencial só onde há proposta, o que ainda não tem proposta, quitado, economia já obtida, as dívidas em atraso, inadimplentes, negativadas, protestadas e na Justiça, os acordos valendo e os CNPJs com restrição — da rede inteira ou de um CNPJ, por etiqueta, com ou sem as contestadas.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Gráficos no Painel: a evolução do saldo devedor mês a mês (a rede e cada CNPJ, com o quitado e as dívidas novas do mês), quanto se deve por credor, categoria e natureza, as faixas de atraso, a evolução por categoria e o comparativo entre devedores. O mês que fechou não muda depois: é a fotografia guardada no dia 1º.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.453.1",
    data: "2026-11-15",
    // Sem migração do CORE: a desta correção é da integração Asaas (4015a, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Venda com acordo em aberto não é cancelada",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Cancelar uma venda que tem parcelas num acordo de renegociação ainda em aberto deixava as parcelas do acordo sendo cobradas e não contava o que o cliente já tinha pago nelas. Agora o cancelamento é recusado, e a tela diz o código do acordo e a quem recorrer: o Financeiro da Franqueadora ou o Admin Master.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.453.0",
    data: "2026-11-15",
    migracao: "0408",
    titulo: "Levantamento de Dívidas: renegociação e encerramento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Renegociar dívida: o acordo com o credor é registrado em três passos (o que entra, as condições com a tabela de parcelas, e o impacto conferido antes de gravar). Os títulos antigos ficam como \"Renegociada\" no Contas a Pagar, as parcelas do acordo viram contas a pagar e se pagam pelo Registrar pagamento de sempre, e o desconto obtido (ou os encargos) entra no resultado como manda a regra da rede.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Acordo quebrado: no dia seguinte ao vencimento de uma parcela sem pagamento chega o aviso; passada a tolerância (3 dias úteis, ou a do acordo), o acordo fica quebrado e o Admin Master também é avisado. Dá para renegociar de novo, registrar que o credor restabeleceu a dívida (o desconto sai com data de hoje) ou, enquanto nada foi pago, desfazer o acordo.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Acordo acima do valor de aprovação (configurável, desligado de fábrica) espera o Admin Master: nada é gerado até ele aprovar, e quem registrou não aprova o próprio acordo.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Encerramento: a dívida quitada ganha um checklist só com o que se aplica a ela (termo de quitação, baixa da negativação com o prazo do credor, protesto cancelado, processo extinto). Tudo resolvido, ela fica \"Quitada — encerrada\". E a nova aba Acordos mostra os que esperam aprovação, os quebrados e os em andamento, com o saldo e as parcelas dos próximos 30 dias.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.452.0",
    data: "2026-11-15",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4015, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Todos os boletos agora",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na venda com boletos, quem fecha escolhe a forma: \"Um boleto por mês\" (o padrão) ou \"Todos os boletos agora\". Na segunda, todos os boletos nascem de uma vez, sem o aviso de criação do Asaas, e o cliente recebe uma mensagem só com o link da lista. Os lembretes de cada parcela continuam normais.",
        papeis: ["commercial_consultant", "receptionist", "unit_manager", "finance_franchisor"],
        manual: "13g.13. Todos os boletos agora",
      },
      {
        tipo: "novidade",
        texto:
          "A lista dos boletos: uma página com o primeiro nome do paciente, o vencimento, o valor, a situação, \"Abrir boleto\" e a linha digitável. O link é gerado nas Cobranças da venda, pode ser revogado, vale até 5 dias depois do último vencimento e mostra quantas vezes foi aberto.",
        papeis: ["commercial_consultant", "receptionist", "unit_manager"],
        manual: "13g.13. Todos os boletos agora",
      },
      {
        tipo: "melhoria",
        texto:
          "Renegociação, cancelamento do plano, troca de vencimento ou valor, baixa em dinheiro ou permuta e quitação por valor menor agora cancelam sozinhas no Asaas os boletos da parcela, depois de você confirmar \"esta operação cancela N boletos já entregues ao cliente\". Quem pode fazer cada operação continua o mesmo.",
        papeis: ["receptionist", "unit_manager", "finance_franchisor"],
        manual: "13g.13. Todos os boletos agora",
      },
      {
        tipo: "aviso",
        texto:
          "Se pagarem um boleto que o riSZon cancelou, o Gerente e o Financeiro recebem um alerta com o valor, a parcela e o que fazer. Se uma operação cancelar o boleto e não entrar no riSZon, ela aparece em Cobranças automáticas como \"operação interrompida\", com o botão para reemitir.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.13. Todos os boletos agora",
      },
    ],
  },
  {
    versao: "0.451.0",
    data: "2026-11-15",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4014, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Cartão parcelado pelo Asaas: devolução, contestação e avisos",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Desistência no cartão parcelado pelo Asaas: o Gerente registra a devolução por Pix nas Cobranças da venda, com o valor, o motivo e o distrato ou termo assinado anexado (sem o anexo, não registra). Só o Financeiro da Franqueadora ou o Admin Master autorizam; autorizada, vira conta a pagar da unidade. O parcelamento continua pago e a taxa da rede continua devida.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "Contestação no cartão: o riSZon lê no Asaas o prazo para mandar os documentos, mostra o prazo nas Cobranças da venda e avisa o Gerente, quem fechou a venda, o Financeiro e o Admin Master quando chega e 2 dias úteis antes do prazo.",
        papeis: ["unit_manager", "commercial_consultant", "finance_franchisor"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "Cartão parcelado vencido sem pagamento: aviso para quem fechou a venda e para o Gerente no dia útil seguinte e de 7 em 7 dias. O link continua valendo; o Gerente decide se cancela ou troca o meio.",
        papeis: ["unit_manager", "commercial_consultant", "receptionist"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "O split do cartão parcelado passa a seguir a tarifa do Asaas do dia da aprovação do cartão, em todas as parcelas. A Central explica o que muda quando a antecipação está ligada e quanto ela custa a mais.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
    ],
  },
  {
    versao: "0.450.0",
    data: "2026-11-14",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4013, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Cartão parcelado pelo Asaas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cartão parcelado pelo Asaas, ao lado da maquininha, na venda direta e no contrato: o paciente paga pelo link, em até 21 vezes, sem juros. O parcelamento nasce inteiro na assinatura e todas as parcelas recebem a baixa na aprovação do cartão; o dinheiro cai mês a mês.",
        papeis: ["commercial_consultant", "receptionist", "unit_manager", "finance_franchisor"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "Antes de confirmar a venda no cartão parcelado pelo Asaas, uma tabela mostra quanto o parcelamento custa à unidade em cada número de parcelas: a tarifa do Asaas, as taxas da rede e o que fica para a unidade.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
      {
        tipo: "novidade",
        texto:
          "Cobranças da venda: o parcelamento no cartão tem um link só (Copiar link e WhatsApp), Gerar parcelamento no Asaas, Cancelar parcelamento e Estornar parcelamento — sempre inteiro. O estorno mostra antes o valor devolvido, a tarifa que não volta e a taxa da rede que continua devida.",
        papeis: ["commercial_consultant", "unit_manager", "finance_franchisor"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
      {
        tipo: "melhoria",
        texto:
          "Taxas da rede: a taxa das parcelas do cartão que ainda vão ser creditadas aparece como \"a reter pelo split\", separada do que já foi pago no split. Ela não vira conta a pagar.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
      {
        tipo: "aviso",
        texto:
          "Central de Configuração › Rede › Comercial: a chave da maquininha na venda direta. Só o Admin Master desliga, depois do teste do cartão parcelado pelo Asaas; fica na Auditoria.",
        papeis: ["franchisor_staff", "finance_franchisor"],
        manual: "13g.12. Cartão parcelado pelo Asaas",
      },
    ],
  },
  {
    versao: "0.449.0",
    data: "2026-11-14",
    // Sem migração do CORE: as desta entrega são da integração Asaas (4011 e 4012, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Venda direta pelo Asaas, dinheiro no caixa e cobrança que nasce sozinha",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Venda direta: cada parcela diz como é paga — pelo Asaas (Pix, boleto ou cartão à vista), em dinheiro ou em permuta. O dinheiro à vista tem o mesmo desconto do antigo depósito à vista. A maquininha fica só no cartão parcelado, até o cartão parcelado pelo Asaas ficar pronto.",
        papeis: ["receptionist", "unit_manager", "commercial_consultant", "sdr"],
        manual: "13g.9. Venda direta: como cada parcela é paga, dinheiro e permuta",
      },
      {
        tipo: "melhoria",
        texto:
          "Baixa em dinheiro de uma parcela que estava no Asaas: o próprio registro cancela a cobrança no Asaas (e é recusado se ela já foi paga lá). A baixa em dinheiro ou permuta fecha a venda, como a confirmação do Asaas. Novo botão Trocar meio na parcela da venda direta.",
        papeis: ["receptionist", "unit_manager", "finance_franchisor"],
        manual: "13g.9. Venda direta: como cada parcela é paga, dinheiro e permuta",
      },
      {
        tipo: "novidade",
        texto:
          "Permuta: só o Gerente ou o Admin Master registram, com a descrição do que foi trocado. Entra na conta Permutas, fora do caixa, do fluxo de caixa e da Conciliação, e aparece numa lista própria nos Repasses da franquia.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.9. Venda direta: como cada parcela é paga, dinheiro e permuta",
      },
      {
        tipo: "novidade",
        texto:
          "Financeiro → Dinheiro no caixa: o dinheiro do balcão ainda não depositado, com aviso depois de 2 dias úteis, e o Registrar depósito com comprovante.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.10. Dinheiro no caixa",
      },
      {
        tipo: "novidade",
        texto:
          "A cobrança nasce sozinha: com a unidade ligada, o contrato assinado cria no Asaas as parcelas que vencem nos próximos 15 dias, e as seguintes nascem 15 dias antes de cada vencimento. Cobranças da venda (no Fechamento e na venda direta) mostra a situação, se o Asaas enviou, se o pagador abriu, e tem Copiar link, WhatsApp, Copiar Pix e linha digitável, com o envio registrado.",
        papeis: ["commercial_consultant", "unit_manager", "finance_franchisor"],
        manual: "13g.11. Cobranças automáticas e Cobranças da venda",
      },
      {
        tipo: "aviso",
        texto:
          "Em testes: a criação automática nasce desligada em todas as unidades. O Admin Master liga em Financeiro → Cobranças automáticas, que também mostra as pendências, as rodadas das rotinas e o Rodar agora.",
        papeis: ["finance_franchisor"],
        manual: "13g.11. Cobranças automáticas e Cobranças da venda",
      },
    ],
  },
  {
    versao: "0.448.0",
    data: "2026-11-14",
    migracao: "0407",
    titulo: "Levantamento de Dívidas: importar a planilha",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Importar planilha: a planilha de dívidas (e a de protestos) é conferida linha a linha antes de gravar — CNPJ errado, devedor não achado, credor a identificar, credores e categorias novos, dívida repetida no arquivo ou já cadastrada, título parecido no Contas a Pagar, protesto ligado à dívida ou que vira dívida nova. Cada linha se corrige ou se ignora; a conferência fica guardada; gravar é um lote só, com etiqueta do dia e os títulos no Contas a Pagar; os totais por CNPJ conferem o que entrou; e dá para desfazer enquanto nada foi pago. Há uma planilha-modelo para baixar.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Nova aba Qualidade dos dados no Levantamento: as dívidas com credor sem CNPJ completo, “A classificar”, vencimento igual à data do levantamento, sem contrato, sem valor original, para desdobrar ou sem conferência recente, cada uma com o link para completar.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.447.0",
    data: "2026-11-14",
    migracao: null,
    titulo: "Repasses da franquia: atualizar o saldo na hora",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Repasses da franquia: o botão Atualizar saldo lê na hora, no Asaas, o saldo da conta da franqueadora (antes, só a leitura da rotina diária das 00:05). Embaixo do valor aparece quando foi a última conferência. Só para quem vê a rede; cada leitura fica registrada.",
        papeis: ["finance_franchisor"],
        manual: "13g.8. Repasses da franquia",
      },
    ],
  },
  {
    versao: "0.446.0",
    data: "2026-11-13",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4010, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Repasses da franquia",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Financeiro → Rede → Repasses da franquia: as taxas da rede que cada unidade paga, no período. O resumo por unidade (devida, paga no split, a receber, conta a pagar aberta e vencida), como o dinheiro entrou (com split e por fora, com a média da rede), o liquidado pelo Asaas conferido cobrança a cobrança, o que ainda está a receber (com o atrasado marcado), as divergências e as dispensas, cada parte com planilha registrada na auditoria. Para quem vê a rede, o saldo da conta Asaas da franqueadora com alerta. Não é o repasse dos dentistas.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.8. Repasses da franquia",
      },
      {
        tipo: "aviso",
        texto:
          "Nasce só para o Admin Master enquanto a integração com o Asaas está em testes. O Gerente e o Franqueado (a própria unidade) e o Financeiro da Franqueadora (a rede) entram quando o Admin liberar a permissão Repasses da franquia.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.8. Repasses da franquia",
      },
    ],
  },
  {
    versao: "0.445.0",
    data: "2026-11-13",
    migracao: "0406",
    titulo: "Levantamento de Dívidas: as dívidas no Contas a Pagar",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A dívida vira título no Contas a Pagar da unidade que deve: a anterior ao riSZon entra como saldo de implantação (sem passar pela DRE), a nova entra como despesa na competência, e a que já estava lançada é vinculada. Antes de salvar, o formulário mostra o que será criado e avisa quando já existe um título parecido. Nova aba Contas a Pagar no detalhe da dívida, com Gerar, Vincular e Registrar pagamento; o valor devido passa a descontar o que já foi pago.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "novidade",
        texto:
          "Relatório Saldo de abertura do passivo, por CNPJ, para o contador: todas as dívidas anteriores à implantação com credor, categoria, conta e o que já foi pago, em PDF e planilha.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "melhoria",
        texto:
          "No Contas a pagar da unidade, os títulos de dívidas antigas aparecem com o selo Saldo de implantação e o código da dívida, com filtro próprio. O vencido deles fica numa linha à parte (não entra em Vencidas nem gera aviso por título), aparece no Painel como Dívidas antigas vencidas e, no Fluxo de caixa, numa coluna própria Dívidas. A DRE, o ponto de equilíbrio, as metas e a hora clínica não mudam.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.444.0",
    data: "2026-11-13",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4009, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Split das cobranças em aberto, estorno pelo riSZon e Taxas da franquia na unidade",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quando uma taxa, campanha, destino ou tarifa do Asaas muda, o riSZon atualiza sozinho o split das cobranças em aberto (a cada 10 minutos, as vencidas primeiro). Só o split muda: o boleto, o Pix e o link continuam os mesmos, e o paciente não recebe aviso. A ficha mostra quando e por quê.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.6. Taxas da franquia e o split",
      },
      {
        tipo: "novidade",
        texto:
          "Pedir estorno pela ficha: o estorno total de uma cobrança paga sai do riSZon. Pix e cartão ficam aguardando a autorização de quem tem o acesso da conta Asaas da unidade (o riSZon nunca pede o código); o boleto manda um link ao pagador para os dados bancários (o Asaas exige celular e e-mail do pagador). Quando o Asaas recusa, a tela mostra o motivo dele. Concluído o estorno, a baixa é desfeita e a taxa da rede continua devida.",
        papeis: ["franchisee", "unit_manager", "finance_franchisor"],
        manual: "13g.7. Pedir estorno",
      },
      {
        tipo: "correcao",
        texto:
          "A baixa que veio do Asaas não pode mais ser estornada à mão no histórico de recebimentos: o estorno manual desfazia a baixa só no riSZon, com o dinheiro ainda recebido no Asaas, e a parcela voltava a aceitar cobrança. Agora é pelo \"Pedir estorno\". As baixas do balcão continuam como antes.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g.7. Pedir estorno",
      },
      {
        tipo: "novidade",
        texto:
          "Central de Configuração → cada unidade → Taxas da franquia: se a unidade emite com split, a fila do split, quem pode pedir estorno e as taxas que valem para ela. O Gerente e o Franqueado veem a da própria unidade; a tela antiga de Taxas da rede saiu.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "13g.6. Taxas da franquia e o split",
      },
      {
        tipo: "novidade",
        texto:
          "Saldo da conta da franqueadora: aviso quando fica negativo (um estorno devolve o split) e, se definido, quando fica abaixo do mínimo da rede.",
        papeis: ["finance_franchisor"],
        manual: "13g.6. Taxas da franquia e o split",
      },
      {
        tipo: "melhoria",
        texto:
          "O webhook de cada conta Asaas se corrige sozinho quando o riSZon passa a ouvir um aviso novo; webhook desatualizado aparece na prontidão da unidade até ser corrigido.",
        papeis: [],
        manual: "13g.1. Aba Conta e tarifas (Admin Master)",
      },
    ],
  },
  {
    versao: "0.443.0",
    data: "2026-11-13",
    migracao: "0405",
    titulo: "Levantamento de Dívidas: restrições, propostas, contatos e anexos",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No detalhe da dívida, quatro abas novas: Restrições (negativação, protesto com cartório, custas e anuência, ação judicial e notificação extrajudicial), Propostas (o histórico de propostas — a nova substitui a anterior e nada se apaga — com desconto e economia calculados), Contatos (cada ligação, mensagem ou e-mail com o credor) e Anexos (contrato, boleto, comprovante, quitação, anuência…). Botões Registrar proposta, Registrar contato e Conferida hoje no alto.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
      {
        tipo: "melhoria",
        texto:
          "A lista de dívidas ganhou os selos Negativada, Protestada, Judicial, Proposta vencendo e Conferir, os filtros por restrição e por proposta, a coluna da proposta com o desconto e os totais de economia, sem proposta, estimado para regularizar e custo total (com as custas de cartório). Dívida sem proposta não conta como desconto.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.442.0",
    data: "2026-11-13",
    migracao: "0404",
    titulo: "Levantamento de Dívidas da rede (primeira etapa)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Financeiro → Rede → Levantamento de Dívidas: as dívidas que a rede deve a bancos, fornecedores, tributos e outros credores, de cada unidade e da franqueadora. Nesta etapa: cadastrar e editar a dívida (devedor, credor, valor e vencimento são os únicos obrigatórios), categorias, naturezas e etiquetas, a origem do lançamento sugerida pela data de implantação do riSZon, a situação que vira sozinha de em atraso para inadimplente, a lista com filtros e totais, os contatos de cobrança de cada credor e o histórico campo a campo. Só o Financeiro da Franqueadora e o Admin Master entram.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro — Levantamento de Dívidas",
      },
    ],
  },
  {
    versao: "0.441.0",
    data: "2026-11-13",
    migracao: "0403",
    titulo: "O financeiro do paciente só para quem trabalha com ele",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "As parcelas, os recebimentos, as renegociações e as cobranças dos pacientes passaram a ser entregues pelo sistema só a quem vê a aba Financeiro da ficha (Gerente, Recepção, Franqueado, Financeiro da Franqueadora e Admin). ASB, TSB e Comprador não recebem mais esses dados por trás da tela. O comercial, o Planner, o SDR e o Coordenador continuam vendo o parcelamento da venda em que trabalham. Nenhuma tela muda.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.440.0",
    data: "2026-11-13",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4008, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Split das taxas da franquia nas cobranças do Asaas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Central de Configuração → Rede → Taxas da franquia: as taxas que a rede cobra das unidades e o split. Nas cobranças emitidas pelo riSZon, royalty, fundo de propaganda, centro de planejamento e comercial saem da própria cobrança, na hora do pagamento, direto para a carteira da rede. A tela de Taxas da rede mudou para esta aba.",
        papeis: ["finance_franchisor"],
        manual: "13g.6. Taxas da franquia e o split",
      },
      {
        tipo: "melhoria",
        texto:
          "A taxa retida pelo split já nasce paga: não entra na conta a pagar de taxa da unidade (nada é cobrado duas vezes) e aparece no apurado do mês como \"pago no split\". O custo continua no resultado da unidade. Recebimento fora do split, como dinheiro e maquininha, continua virando conta a pagar.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.6. Taxas da franquia e o split",
      },
      {
        tipo: "aviso",
        texto:
          "Não existe mais desconto por pagar em dia nas taxas da franquia: o campo saiu da tela de taxas. Pagamentos já registrados não mudam.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.6. Taxas da franquia e o split",
      },
      {
        tipo: "aviso",
        texto:
          "Por enquanto, se uma taxa mudar com a cobrança em aberto, o split já enviado não é atualizado: o que faltar acima de R$ 0,10 vira conta a pagar, e o que passar vira aviso ao Financeiro. A atualização automática vem na próxima entrega.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.6. Taxas da franquia e o split",
      },
    ],
  },
  {
    versao: "0.439.0",
    data: "2026-11-13",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4007, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Régua de avisos do Asaas e comprovante",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Central de Configuração → Cobrança e comunicação: a régua de avisos que o Asaas manda ao pagador (cobrança criada, lembretes, vencida, pagamento recebido), com os canais e-mail, SMS, WhatsApp e ligação. Uma régua só para a rede; cada unidade liga ou desliga. A aba mostra o custo estimado por mês e quantos pagadores estão sem e-mail ou sem celular.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.5. Régua de avisos do Asaas e comprovante",
      },
      {
        tipo: "aviso",
        texto:
          "Nenhuma unidade nasce com a régua ligada, e nenhuma liga antes de o Admin Master declarar que o termo de privacidade foi atualizado com o Asaas. Com a régua desligada, o Asaas não envia nada ao pagador, nem a confirmação de pagamento.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "13g.5. Régua de avisos do Asaas e comprovante",
      },
      {
        tipo: "aviso",
        texto:
          "Fora da produção (treino), o riSZon só manda ao Asaas o e-mail e o celular de uma lista de permitidos, que começa vazia: o sandbox do Asaas envia de verdade. Os demais pagadores ficam com os avisos desligados.",
        papeis: [],
        manual: "13g.5. Régua de avisos do Asaas e comprovante",
      },
      {
        tipo: "novidade",
        texto:
          "Na ficha do paciente, aba Financeiro: \"Não receber avisos de cobrança\", para quando o paciente ou o responsável pedir. Vale para o CPF em todas as unidades, com o motivo registrado. Voltar a receber é com o Gerente ou o Financeiro.",
        papeis: ["receptionist", "unit_manager", "finance_franchisor"],
        manual: "13g.5. Régua de avisos do Asaas e comprovante",
      },
      {
        tipo: "novidade",
        texto:
          "Cobrança paga pelo Asaas ganha \"Ver comprovante\" e \"Enviar comprovante pelo WhatsApp\", com a mensagem pronta. Vale mesmo com a régua desligada.",
        papeis: ["receptionist", "unit_manager", "finance_franchisor", "franchisee"],
        manual: "13g.5. Régua de avisos do Asaas e comprovante",
      },
    ],
  },
  {
    versao: "0.438.0",
    data: "2026-11-12",
    migracao: null,
    titulo: "Recebíveis: as cobranças das empresas do Empresarial",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "As mensalidades e implantações das empresas do Empresarial ainda não pagas passaram a aparecer em Financeiro → Recebíveis da Franqueadora e em Recebíveis da rede, num bloco próprio \"Empresas (Empresarial)\": quanto há a receber, quanto venceu, a inadimplência das empresas e a lista. Esses números ficam fora da inadimplência dos pacientes. A baixa continua em Empresarial → Cobranças.",
        papeis: ["finance_franchisor"],
        manual: "2.4. Recebíveis e inadimplência",
      },
    ],
  },
  {
    versao: "0.437.0",
    data: "2026-11-12",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4006, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Selo \"Em atraso\" e Painel de cobranças",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O selo \"Em atraso há N dias\" aparece no alto da ficha do paciente, no card e na janela da agenda e no cockpit da avaliação, sem valor nenhum. Serve para tratar do pagamento com discrição, no balcão, fora da sala clínica. Não bloqueia agendamento nem atendimento.",
        papeis: ["unit_manager", "franchisee"],
        manual: "13g.3. Selo \"Em atraso\"",
      },
      {
        tipo: "aviso",
        texto:
          "\"Em atraso\" agora conta depois de 3 dias úteis do vencimento (o tempo da compensação do boleto): vale para o aviso no alto da ficha, o número vermelho da aba Financeiro e o filtro da lista de Prontuários. Multa e juros não mudam. Dentro da aba Financeiro, a parcela passada do vencimento aparece como \"vencida\" (\"vencida há 3 dias\", o cartão e o filtro \"Vencidas\").",
        papeis: ["receptionist", "unit_manager", "franchisee", "finance_franchisor"],
        manual: "13g.3. Selo \"Em atraso\"",
      },
      {
        tipo: "novidade",
        texto:
          "Na Central de Configuração, aba Financeiro da rede: depois de quantos dias úteis a parcela conta como \"em atraso\" (padrão 3).",
        papeis: ["finance_franchisor"],
        manual: "13g.3. Selo \"Em atraso\"",
      },
      {
        tipo: "novidade",
        texto:
          "Financeiro → Cobranças: o que o Asaas ainda vai creditar, por data prevista (hoje, 7, 30 e 60 dias e dia a dia), com bruto, taxa e líquido, e a lista das cobranças emitidas pelo riSZon, com planilha. Por enquanto só para o Admin Master, em testes.",
        papeis: [],
        manual: "13g.4. Painel de cobranças",
      },
      {
        tipo: "aviso",
        texto:
          "O arredondamento automático do Asaas (Central de Configuração, aba Financeiro da rede) agora vai até R$ 1,00, porque fecha o saldo sem passar pelo Gerente.",
        papeis: ["finance_franchisor"],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "correcao",
        texto:
          "Na ficha do paciente, o \"Cliente desde\" contava 24 horas como um dia: quem foi cadastrado à noite aparecia como \"hoje\" na manhã seguinte. Agora conta os dias do calendário.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.436.0",
    data: "2026-11-12",
    migracao: "0402",
    titulo: "Repasse: o roteiro da divergência e o valor novo que volta para aprovação",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quando um procedimento contestado chega ao Financeiro, \"Resolver a divergência\" abre um passo a passo: entender o caso, conversar com a unidade e com o dentista (com botões de WhatsApp com mensagem pronta, ligar e Chat) e só então decidir, com uma orientação que vai para os dois.",
        papeis: ["finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "melhoria",
        texto:
          "O valor novo decidido pelo Financeiro não é mais pago direto: a unidade confirma que está ciente e o dentista aceita. Se o dentista não concordar, volta uma última vez ao Financeiro, que decide de vez.",
        papeis: ["finance_franchisor", "unit_manager", "clinical_coordinator", "dentist"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "melhoria",
        texto:
          "Procedimento adiado volta no relatório seguinte dizendo de qual relatório veio e por quê. As opções do Financeiro mudaram de nome: \"Pagar com outro valor\" e \"Tirar deste relatório\" (adiar volta com o mesmo valor).",
        papeis: ["finance_franchisor", "unit_manager", "dentist"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "melhoria",
        texto:
          "\"Registrar falha\" explica, antes de registrar, quando usar, quem decide e o que pode acontecer depois, com exemplos.",
        papeis: ["finance_franchisor", "unit_manager", "clinical_coordinator"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "correcao",
        texto:
          "O valor corrigido de um repasse passa a aparecer também no Histórico de repasse (antes ficava só no relatório).",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.435.0",
    data: "2026-11-11",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4005, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Pagamento pelo Asaas dá baixa sozinho (em testes)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quando o paciente paga uma cobrança do Asaas, o riSZon dá a baixa sozinho, com a taxa e a data em que o dinheiro cai, e fecha a venda se for o primeiro pagamento. A baixa aparece como “Asaas (automático)”. Por enquanto só nas unidades de teste.",
        papeis: ["receptionist", "unit_manager", "finance_franchisor"],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "novidade",
        texto:
          "Pagamento pelo Asaas de uma cobrança já cancelada ou de parcela já paga não vira baixa em dobro: aparece na ficha como pagamento em duplicidade, para o Gerente ou o Financeiro devolver ou abater em outra parcela.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "novidade",
        texto:
          "Na Central de Configuração, aba Financeiro da rede: o arredondamento automático do Asaas (padrão R$ 0,10). Na aba Conta e tarifas, o Admin vê e reprocessa os avisos do Asaas que deram erro.",
        papeis: ["finance_franchisor"],
        manual: "13g. A Central de Configuração",
      },
    ],
  },
  {
    versao: "0.434.0",
    data: "2026-11-11",
    migracao: "0401",
    titulo: "Repasse dos dentistas: o histórico, a rede e a evolução de cada dentista",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Financeiro → Histórico de repasse: mês a mês e dentista a dentista, quanto foi produzido (o valor vendido dos procedimentos), o repasse, os descontos, o pago e o que falta pagar. Os dentistas aparecem lado a lado, em ordem de nome, e a planilha sai pelo botão Baixar planilha.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Histórico de repasse → clique no dentista: o gráfico dos últimos 12 meses com a produção e o repasse lado a lado, o quanto o repasse representa da produção e a tabela mês a mês. Dá para imprimir ou salvar em PDF.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Painel da rede → aba Repasses: o repasse de cada unidade no mês (apurado, descontos, pago, a pagar e vencido), com a cor de atenção, o Abrir na unidade e a planilha.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "Repasses → Meus repasses: o gráfico do seu repasse nos últimos 12 meses, em todas as unidades em que você atende, já com os descontos.",
        papeis: ["dentist", "planner_dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
    ],
  },
  {
    versao: "0.433.0",
    data: "2026-11-11",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4004, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Cobrança de parcela pelo Asaas (em testes) e quitação por valor menor",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na ficha do paciente, aba Financeiro, a parcela em aberto pode ganhar a cobrança no Asaas (boleto, Pix ou cartão à vista), em nome do responsável financeiro quando houver, com o link pronto para copiar ou mandar pelo WhatsApp. Por enquanto só para o Admin Master, em testes.",
        papeis: [],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "novidade",
        texto:
          "O Gerente da unidade pode quitar a parcela por um valor menor que o devido, com motivo: a diferença é dispensada (primeiro juros, depois multa, benefício perdido e principal), fica registrada com o nome de quem fez e a Franqueadora vê.",
        papeis: ["unit_manager"],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "aviso",
        texto:
          "Dar baixa continua igual: o valor já vem calculado com multa e juros, e receber menos vira baixa parcial (o saldo fica em aberto). Só o Gerente e o Admin podem quitar por um valor menor. Quando a parcela tiver cobrança ativa no Asaas, use “Recebeu no balcão”.",
        papeis: ["receptionist", "unit_manager", "finance_franchisor"],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "novidade",
        texto:
          "Na Central de Configuração, aba Financeiro da rede: o limite de dias para a nova cobrança de uma parcela vencida (padrão 7).",
        papeis: ["finance_franchisor"],
        manual: "13g. A Central de Configuração",
      },
    ],
  },
  {
    versao: "0.432.0",
    data: "2026-11-11",
    migracao: "0400",
    titulo: "Repasse dos dentistas: o desconto por falha do dentista",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Repasses → Ocorrências de falha: quando um procedimento que já tem repasse é reprovado no controle de qualidade ou é de uma venda cancelada, abre uma ocorrência sozinha. Quem aprova a equipe decide, com motivo, se foi falha do dentista. Foi falha: o valor pago volta como desconto no próximo relatório dele (ou deixa de ser pago, se ainda não entrou em relatório). Refeito pelo mesmo dentista, nada se desconta.",
        papeis: ["unit_manager", "clinical_coordinator", "finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "No relatório de repasse, o botão Registrar falha abre uma ocorrência à mão, para os casos que o sistema não percebe sozinho (uma reclamação, um acordo com o cliente).",
        papeis: ["unit_manager", "clinical_coordinator", "finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "melhoria",
        texto:
          "Quando outro dentista refaz um procedimento reprovado e o primeiro teve a falha confirmada, quem refez passa a receber o repasse do procedimento.",
        papeis: ["dentist", "planner_dentist", "unit_manager"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "novidade",
        texto:
          "Meus repasses: o desconto por falha aparece como linha negativa no relatório, com o motivo, e pode ser contestado como qualquer linha. Se o desconto passar do repasse do pagamento, o que sobra vai para o próximo relatório.",
        papeis: ["dentist", "planner_dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
    ],
  },
  {
    versao: "0.431.0",
    data: "2026-11-11",
    migracao: "0399",
    titulo: "Venda direta volta a fechar",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Venda direta: desde 09/11 o último passo do fechamento (contrato assinado + pagamento confirmado) dava erro e a venda ficava em \"aguardando fechamento\"; a venda direta de valor zero, que fecha sozinha, nem chegava a ser criada. Agora as duas fecham de novo, e a receita entra no Financeiro no dia do fechamento. A venda pela negociação (Comercial) não foi afetada.",
        papeis: ["commercial_consultant", "receptionist", "unit_manager"],
      },
    ],
  },
  {
    versao: "0.430.0",
    data: "2026-11-11",
    migracao: "0398",
    titulo: "Repasse: venda cancelada no meio paga as sessões feitas",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Repasse: quando a venda é cancelada no meio de um procedimento de várias sessões, o dentista recebe pelo que fez, proporcional às sessões concluídas (fez 2 de 3, recebe 2/3 do repasse). Antes, o procedimento ficava esperando a sessão cancelada e o repasse não saía nunca. Em Financeiro → Repasses a linha mostra \"pago em parte: 2 de 3 sessões\". Os casos que já estavam presos foram lançados com a data da última sessão feita.",
        papeis: ["dentist", "clinical_coordinator", "unit_manager"],
        manual: "6.4. Dentista (executor)",
      },
    ],
  },
  {
    versao: "0.429.0",
    data: "2026-11-11",
    migracao: "0397",
    titulo: "Assinatura digital: ajustes finos da revisão (botões, cancelamento, painel)",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Cancelar um pacote não faz mais ele aparecer como \"Recusado\" (e contar como recusa do paciente) quando o aviso da ZapSign chega antes: fica Cancelado, com o motivo digitado.",
        papeis: "todos",
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
      {
        tipo: "correcao",
        texto:
          "A equipe da Franqueadora que tem a permissão passa a ver os botões (ver, baixar, reenviar, cancelar) também nos pacotes das unidades do seu escopo.",
        papeis: ["finance_franchisor", "franchisor_staff"],
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
      {
        tipo: "correcao",
        texto:
          "Aberta a ficha numa unidade com quem o paciente só está compartilhado, o envio para assinatura usa a unidade do paciente (antes a janela era preenchida e o envio recusado no fim).",
        papeis: "todos",
        manual: "13d.1. Enviar um documento para o paciente assinar (0.374.0)",
      },
      {
        tipo: "correcao",
        texto:
          "O painel da unidade das assinaturas mostra só as unidades onde a pessoa tem essa permissão; e o relatório em páginas não pula nem repete pacote.",
        papeis: "todos",
        manual: "13d.7. O painel e os relatórios (0.381.0)",
      },
    ],
  },
  {
    versao: "0.428.0",
    data: "2026-11-11",
    migracao: "0396",
    titulo: "Assinatura digital: cópia com o PDF, prazo até 23:59, falhas que avisam e reenvio com dados novos",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O link de assinatura vale até as 23:59 de Brasília do último dia (antes vencia às 20:59). E se alguém assinou na ZapSign bem no limite, a conferência de hora em hora acerta o pacote para Assinado.",
        papeis: "todos",
        manual: "13d.6. O que o sistema faz sozinho: lembretes, vencimento e consumo (0.380.0)",
      },
      {
        tipo: "correcao",
        texto:
          "A cópia assinada ao cliente vai a cada pessoa do lado do cliente com e-mail e só sai com o PDF assinado anexado — antes podia sair sem o anexo. Alerta de consumo antigo não sai mais quando o e-mail for ligado.",
        papeis: "todos",
        manual: "13d.6. O que o sistema faz sozinho: lembretes, vencimento e consumo (0.380.0)",
      },
      {
        tipo: "novidade",
        texto:
          "O Admin Master e quem enviou o pacote recebem aviso no sino quando o contrato foi assinado mas a venda não fechou sozinha, quando o selo do contrato do lead não foi marcado, quando o PDF assinado não veio da ZapSign ou quando um envio que falhou deixou o documento aberto lá. Rotina diária parada também avisa.",
        papeis: ["unit_manager"],
        manual: "13d.6. O que o sistema faz sozinho: lembretes, vencimento e consumo (0.380.0)",
      },
      {
        tipo: "correcao",
        texto:
          "Reenviar como novo pacote leva o CPF, o telefone e o e-mail do cadastro de hoje e confere os dados como no envio; e não reenvia documento que já foi assinado por todos em outro pacote (para um documento novo, use Enviar para assinatura, que pede o motivo).",
        papeis: "todos",
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
      {
        tipo: "correcao",
        texto:
          "\"É a sua vez de assinar\" chega também a quem já tinha aberto o link antes da sua vez.",
        papeis: "todos",
        manual: "13d.3. Quem assina pela Risarte: Minhas assinaturas pendentes (0.375.0)",
      },
    ],
  },
  {
    versao: "0.427.0",
    data: "2026-11-11",
    // Sem migração do CORE: a desta entrega é da integração Asaas (4003, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Central de Configuração: abas Financeiro e Comercial, e o responsável financeiro",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A Configuração financeira (multa, juros, arredondamento e alertas) e as Regras Comerciais passaram para a Central de Configuração, nas abas Financeiro e Comercial. Os menus antigos levam até lá. Na unidade, cada campo diz se está herdado da rede ou personalizado; campo vazio segue a rede.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "aviso",
        texto:
          "A carência de multa e juros agora é fixa em zero: o Asaas não aplica carência, então multa e juros contam do dia seguinte ao vencimento.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "novidade",
        texto:
          "No cadastro do paciente, marque qual responsável é o financeiro (quem paga as cobranças). Paciente menor precisa de um marcado; adulto pode ter um responsável financeiro opcional, quando outra pessoa paga o tratamento.",
        papeis: ["receptionist", "sdr"],
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.426.0",
    data: "2026-11-11",
    migracao: "0395",
    titulo: "Assinatura digital: anexos grandes, envio sem duplicar e o link do paciente protegido",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Os PDFs avulsos do pacote (exames, termos de fora) voltaram a aceitar até 8 MB cada: antes, qualquer arquivo acima de 1 MB dava erro ao preparar.",
        papeis: "todos",
        manual: "13d.1. Enviar um documento para o paciente assinar (0.374.0)",
      },
      {
        tipo: "correcao",
        texto:
          "Clicar duas vezes em Enviar para assinatura, ou enviar o mesmo pacote em duas abas, não cria mais dois documentos na ZapSign: a segunda tentativa avisa que o pacote já está sendo enviado.",
        papeis: "todos",
        manual: "13d.1. Enviar um documento para o paciente assinar (0.374.0)",
      },
      {
        tipo: "correcao",
        texto:
          "O link de assinatura de cada pessoa e os dados dela (CPF, telefone, e-mail) só saem para quem pode reenviar; e todo PDF de pacote, aberto ou baixado, passa pelo sistema, que confere a permissão e registra na Auditoria.",
        papeis: "todos",
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
    ],
  },
  {
    versao: "0.425.0",
    data: "2026-11-11",
    migracao: "0394",
    titulo: "Venda direta: o preço é sempre o do catálogo",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Venda direta: o sistema confere, na hora de lançar, que o preço de cada procedimento é o do catálogo da unidade, que o procedimento pode ser lançado pela sua função e que o desconto do programa (Empresarial ou PPR+) é de um cliente que participa dele. Se o preço mudou enquanto a tela estava aberta, aparece \"O preço de um procedimento mudou desde que a tela abriu\" — atualize a página e lance de novo.",
        papeis: ["receptionist", "sdr", "clinical_coordinator", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.424.0",
    data: "2026-11-11",
    migracao: null,
    titulo: "Certificação do Financeiro: o item da Conciliação com o nome certo",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Missão do Financeiro da Franqueadora: o item \"Lançamentos no razão\" passou a se chamar \"Lançamentos pela Conciliação\" — ele conta só o que é lançado em Financeiro → Conciliação → Lançar; o cadastro de bens não entra. A contagem não mudou. (OC-00176)",
        papeis: ["finance_franchisor"],
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.423.0",
    data: "2026-11-11",
    // Sem migração do CORE: as desta entrega são da integração Asaas
    // (4000 a 4002, ASAAS_MIGRATION).
    migracao: null,
    titulo: "Central de Configuração: a conta Asaas de cada unidade (primeira etapa)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Administração → Central de Configuração (só o Admin Master, por enquanto): a conta Asaas de cada unidade, com a chave gravada num cofre e nunca mais exibida, o termo de autorização do franqueado, as tarifas do Asaas por meio de pagamento e a lista do que falta para a unidade poder cobrar. Nada é cobrado ainda, e só contas de teste são aceitas.",
        papeis: [],
        manual: "13g. A Central de Configuração",
      },
      {
        tipo: "aviso",
        texto:
          "O riSZon confere cada conta Asaas uma vez por semana. Se o Asaas recusar a chave, a unidade deixa de estar pronta para cobrar e o Admin Master recebe um aviso no sino.",
        papeis: [],
        manual: "13g. A Central de Configuração",
      },
    ],
  },
  {
    versao: "0.422.0",
    data: "2026-11-10",
    migracao: "0393",
    titulo: "Repasse dos dentistas: o pagamento pelo relatório",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Relatórios de repasse: o que o aprovador e o dentista aprovaram vira conta a pagar pelo botão Gerar conta a pagar (no relatório) ou Gerar as contas a pagar (todos da unidade). Cada procedimento entra em uma conta só; gerar de novo não leva o que já foi. O vencimento é o dia 15: liberado até o dia 10 vence no mesmo mês; depois, no mês seguinte. O pagamento continua em Contas a pagar.",
        papeis: ["finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Meus repasses: o relatório mostra o pagamento — programado para o dia 15, ou pago, com a data. O sino avisa quando o pagamento é programado e quando é feito.",
        papeis: ["dentist", "planner_dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "aviso",
        texto:
          "Financeiro → Repasses: o botão Fechar o mês e gerar contas a pagar saiu, junto com o bônus do período em percentual. O repasse agora é pago só pelos Relatórios de repasse. Os meses já fechados pelo caminho antigo continuam como estão.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "melhoria",
        texto:
          "A conta a pagar do repasse entra no resultado (DRE) pelo mês do relatório. Antes, o repasse só aparecia quando era pago.",
        papeis: ["finance_franchisor", "unit_manager"],
      },
    ],
  },
  {
    versao: "0.421.0",
    data: "2026-11-10",
    migracao: "0392",
    titulo: "Sugestões da equipe: contrato no papel só com o papel anexado, a fila A apresentar por data, a sequência no fim do plano, a reavaliação no Planejamento e títulos do estoque",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "Fechamento da venda: para marcar Contrato assinado à mão (contrato assinado no papel), é preciso anexar a foto ou o PDF do contrato assinado. Sem o arquivo, o sistema não marca. O papel fica na aba Documentos do paciente e no Fechamento. Pela assinatura digital, nada muda. (OC-00171)",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "Comercial: a coluna A apresentar põe em cima quem já chegou à clínica, depois as apresentações da mais próxima para a mais distante, e por último quem está sem agendamento; e ganhou os filtros Hoje, Próximos 3 dias e Sem agendamento. (OC-00169)",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "Plano de tratamento: o botão Abrir Atendimentos e sequência fica também no fim da página, perto do envio — não precisa mais subir a página inteira. (OC-00154)",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "Agenda: para o cliente no Centro de Planejamento, dá para agendar uma Reavaliação com o Coordenador quando falta algo para montar o plano (foto, raio-X). O cliente continua no Planejamento. (OC-00170)",
        papeis: ["receptionist", "clinical_coordinator", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "Estoque: os títulos de cada área da tela (Lançar movimento, Saldo, Kits, Últimos movimentos…) ficaram maiores e destacados. (OC-00139)",
        papeis: ["asb", "tsb", "unit_manager"],
      },
    ],
  },
  {
    versao: "0.420.0",
    data: "2026-11-10",
    migracao: "0391",
    titulo: "Repasse dos dentistas, etapa 3: a aprovação de quem responde pela equipe e do dentista",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Menu Repasses → Meus repasses: o dentista confere o relatório de repasse dele (um por unidade) e aprova ou contesta cada procedimento. O que ele não contestar fica aprovado e liberado para pagamento; contestar exige motivo e explicação.",
        papeis: ["dentist", "clinical_coordinator", "planner_dentist"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "novidade",
        texto:
          "Menu Repasses → Para eu aprovar: o Gerente confere os relatórios de repasse da equipe, um por vez, pode tirar um procedimento com motivo, devolver ao Financeiro ou aprovar e enviar ao dentista. Na unidade sem Gerente, quem confere é o Coordenador clínico.",
        papeis: ["unit_manager", "clinical_coordinator"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Relatórios de repasse: o Financeiro da Franqueadora envia o rascunho para aprovação (um ou todos de uma vez) e dá a decisão final quando o dentista contesta duas vezes o mesmo procedimento — manter, corrigir o valor ou excluir, sempre com motivo.",
        papeis: ["finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "aviso",
        texto:
          "O dentista tem 5 dias úteis para responder ao relatório. O sistema lembra no 3º dia e avisa quem aprova quando o prazo vence, mas nunca aprova sozinho: sem a resposta do dentista, o pagamento não é liberado.",
        papeis: ["dentist", "clinical_coordinator", "planner_dentist", "unit_manager"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "aviso",
        texto:
          "Ninguém aprova o próprio relatório de repasse. Quando o relatório é de quem aprovaria (o Coordenador que também atende), a conferência passa ao Financeiro da Franqueadora — e não pode ser a mesma pessoa que enviou o relatório.",
        papeis: ["unit_manager", "clinical_coordinator", "finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.419.0",
    data: "2026-11-10",
    migracao: "0390",
    titulo: "Repasse dos dentistas, etapa 2: o relatório de repasse",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Financeiro → Relatórios de repasse: um relatório por dentista e por unidade, com a data de finalização, o procedimento, o cliente e o valor de cada um, e o nível do dentista. Dá para gerar o de um dentista ou o de todos de uma vez.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "No relatório, um procedimento pode ser excluído com motivo obrigatório: adiar (volta no próximo relatório) ou não pagar (fica fora até alguém reverter, com motivo). Fica registrado quem fez e quando.",
        papeis: ["finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "aviso",
        texto:
          "Quem gera e ajusta o relatório de repasse é o Financeiro da Franqueadora. O Gerente e o franqueado acompanham os relatórios da própria unidade. Um procedimento só entra em um relatório por vez, e o que saiu com R$ 0,00 não entra.",
        papeis: ["finance_franchisor", "unit_manager", "franchisee"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "aviso",
        texto:
          "O botão Fechar o mês, em Repasses, deixa de levar o procedimento que está em um relatório de repasse ou marcado como não pagar.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.418.0",
    data: "2026-11-10",
    migracao: "0389",
    titulo: "Relatos da equipe: o dentista vê os procedimentos, a apresentação online fora da recepção e a venda fechada no cockpit",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O dentista volta a ver, na ficha do cliente, a lista de procedimentos em Sessões & Procedimentos — antes ela aparecia vazia (0/0) para todo dentista, com o tempo de cadeira preenchido ao lado. (OC-00172, OC-00173)",
        papeis: ["dentist"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "correcao",
        texto:
          "Quando a recepção inicia hoje um horário marcado para outro dia, o Desenvolvimento Clínico do dentista mostra os procedimentos daquele atendimento para dar baixa. (OC-00172)",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "correcao",
        texto:
          "Apresentação comercial: a recepção continua registrando a chegada. Quando o consultor inicia a apresentação no funil, o cliente que chegou passa para Em atendimento — também quando a chegada foi num agendamento de outro dia, que antes ficava Em espera para sempre — e, quando ele finaliza, para Concluído. O que ficar em A chegar ou Em espera é apresentação que não aconteceu: reagende e converse com o Comercial. (OC-00146)",
        papeis: ["receptionist", "unit_manager", "commercial_consultant"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "Cockpit do Consultor: com a venda fechada, a faixa de etapas mostra a negociação aceita, o contrato e o pagamento como feitos (antes dizia Ainda não salva e Depois do aceite), e o Fechamento diz se o contrato foi assinado no papel (marcado à mão) ou pela assinatura digital. (OC-00171)",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "Plano de tratamento: a opção sem procedimento (por exemplo, só com a proposta ortodôntica) ganhou um aviso que diz o que fazer — incluir o procedimento de Ortodontia; e a sequência confirmada avisa que ainda dá para ajustar até enviar ao Coordenador. (OC-00152, OC-00157)",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.417.0",
    data: "2026-11-10",
    migracao: "0387",
    titulo: "Repasse dos dentistas, etapa 1: pendências com o motivo, recalcular o que saiu zerado e travas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Financeiro → Repasses ganhou o quadro Pendências do repasse: o que saiu com R$ 0,00 (e por quê), os procedimentos de várias sessões que ainda estão em andamento e as sessões concluídas sem procedimento do catálogo.",
        papeis: ["unit_manager", "finance_franchisor", "franchisee"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Repasse que saiu com R$ 0,00 pode ser recalculado depois de definir o nível do dentista ou o valor na tabela — um por vez ou todos de uma vez. Fica registrado quem recalculou. Repasse que já tem valor continua congelado.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Procedimentos: a caixa Sem repasse marca o procedimento que não paga o dentista de propósito (a consulta de avaliação, por exemplo). Ele deixa de aparecer como pendência.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "aviso",
        texto:
          "Repasse que já entrou em fechamento não pode mais ser alterado nem apagado, e uma sessão que já tem repasse não pode ser apagada.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.416.0",
    data: "2026-11-10",
    migracao: "0386",
    titulo: "Preço dentro da faixa, agenda começando no domingo e a função no gênero da pessoa",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Venda direta: o desconto que deixa um procedimento abaixo do preço mínimo, ou o acréscimo que passa do máximo, é recusado ao salvar as condições — a mensagem diz qual procedimento e quanto.",
        papeis: ["receptionist", "sdr", "clinical_coordinator", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "Procedimentos: o preço padrão, o preço da unidade e o preço agendado não podem passar do preço máximo do procedimento.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "melhoria",
        texto:
          "Agenda: a semana começa no domingo (vistas Semana e Mês e a janela \"Ver agenda\"). Os dias em que a unidade não atende continuam escondidos na semana quando não têm agendamento.",
        papeis: "todos",
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "Risartanos e Meu cadastro: a função da pessoa aparece no gênero da ficha (\"Coordenadora Clínica\", \"Consultora Comercial\"). Sem gênero na ficha, fica como antes.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.415.0",
    data: "2026-11-10",
    migracao: "0385",
    titulo: "Quem deu a baixa nas mensalidades da Ortodontia e nas cobranças do Empresarial",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Ortodontia → Mensalidades e ficha do caso: a mensalidade paga mostra quem deu a baixa e quando (\"Baixa por Fulano em 10/11/2026 às 14:32\").",
        papeis: ["unit_manager", "finance_franchisor", "receptionist", "franchisee"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "Empresarial → Cobranças: a cobrança paga mostra quem deu a baixa e quando. Vale para as baixas feitas daqui para frente; nas antigas o sistema não guardou o nome.",
        papeis: ["finance_franchisor", "rislife_consultant", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.414.0",
    data: "2026-11-10",
    migracao: "0383",
    titulo: "Decisões do dono: almoço da rede, comissão em massa em R$, margem pela sequência e mais",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Agenda → Configuração: a unidade que não definiu o próprio almoço passa a seguir o almoço da rede, mesmo tendo horário de funcionamento próprio. O cartão \"Horário de almoço\" ganhou a opção \"Seguir o padrão da rede\"; desmarque para ter almoço próprio ou para ficar sem almoço.",
        papeis: ["unit_manager", "receptionist", "sdr"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "correcao",
        texto:
          "Precificação → Comissão em massa: informe o valor em R$ OU o percentual (não os dois). O que fica gravado é sempre o valor em R$ — o percentual é calculado sobre o preço padrão de cada procedimento, como no cadastro.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "correcao",
        texto:
          "Negociação: o quadro \"Margem da venda\" conta a hora de cadeira pelo tempo da sequência de sessões montada (o mesmo total que a tela mostra), e não mais pela soma dos itens. A margem aparecia menor do que é quando sessões eram juntadas.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "correcao",
        texto:
          "Ortodontia: dar baixa com desconto de pontualidade numa mensalidade de um mês já fechado não dá mais erro. A receita do mês fechado continua cheia e o desconto aparece como \"Descontos concedidos\" no mês do pagamento.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "aviso",
        texto:
          "Risartanos: a função Financeiro da Franqueadora trabalha sempre com todas as unidades. A escolha \"Específicas\" deixou de ser oferecida para ela.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "aviso",
        texto:
          "Procedimentos: as consultas de urgência não podem mais ser marcadas como \"a assistente virtual pode oferecer\". A assistente reconhece a urgência e passa para a equipe.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "correcao",
        texto:
          "Certificação: quatro itens da missão que a função não conseguia cumprir foram acertados. \"Avaliações enviadas ao Planejamento\" e \"Reavaliações concluídas\" contam o que o Coordenador faz no Cockpit de Avaliação; \"Informações complementares\" passou do Planner para o Coordenador; \"Pedidos enviados ao fornecedor\" passou do Comprador para o Gerente; e \"Consentimentos\" saiu da Recepção.",
        papeis: ["clinical_coordinator", "planner_dentist", "purchaser", "unit_manager", "receptionist"],
        manual: "Quando você cumpre a missão",
      },
      {
        tipo: "correcao",
        texto:
          "Empresarial → Importar Excel: titulares e dependentes entram juntos, de uma vez — se algo for recusado, nada fica pela metade. E a planilha passa a respeitar a quantidade de dependentes do contrato, como o cadastro um a um.",
        papeis: ["rislife_consultant", "unit_manager"],
        manual: "2. Início rápido",
      },
    ],
  },
  {
    versao: "0.413.0",
    data: "2026-11-10",
    // Sem migração do CORE: a desta entrega é da Rita (3006, RITA_MIGRATION).
    migracao: null,
    titulo: "Assistente virtual: o que a Rita sabe de cada unidade",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Novo menu Assistente virtual: unidade por unidade, o que a Rita (a assistente do WhatsApp que está sendo preparada) vai dizer — endereço, horários, feriados, o valor da avaliação, para quem ela passa o atendimento — e, em destaque, o que ainda falta para ela poder ser ligada. O Gerente vê a da unidade dele e pode desligá-la; ligar é só do Admin Master. Hoje ela está desligada em toda a rede e ainda não fala com ninguém.",
        papeis: ["unit_manager", "franchisor_staff"],
        manual: "13f. A assistente virtual (Rita)",
      },
    ],
  },
  {
    versao: "0.412.0",
    data: "2026-11-10",
    migracao: "0378",
    titulo: "Lista de compras, margem da compra parcial e o profissional do agendamento conferido no banco",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Compras → Pedir: \"Gerar lista de compras\" não cria mais uma lista nova quando a unidade já tem uma lista em Rascunho vazia do mesmo tipo — ela reaproveita essa. Clique duplo não gera duas listas.",
        papeis: ["unit_manager", "clinical_coordinator", "asb", "tsb"],
        manual: "Fluxo 5 — Compras: pedir, negociar, aprovar e receber",
      },
      {
        tipo: "correcao",
        texto:
          "Negociação com compra parcial: o quadro \"Margem da venda\" deixa de contar o repasse do dentista dos itens que o cliente tirou. A margem aparecia menor do que é.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "correcao",
        texto:
          "Agenda e Atendimento: trocar o profissional de um agendamento (inclusive a troca de última hora) por alguém que não atende aquele tipo de compromisso na unidade é recusado, com a mensagem \"O profissional escolhido não atende este tipo de compromisso nesta unidade\".",
        papeis: ["receptionist", "sdr", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.411.0",
    data: "2026-11-10",
    titulo: "Contagens que não mentem nas outras telas e campos de busca sem aviso",
    migracao: null,
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O sino, o cartão \"Contas aguardando autorização\" do Financeiro, o Chat e as telas da assinatura digital mostram um traço (—) quando o sistema não consegue contar, em vez de um zero. No Início, o cartão da Ortodontia sem horário de instalação faz o mesmo.",
        papeis: "todos",
        manual: "2.2. A tela de Início",
      },
      {
        tipo: "correcao",
        texto:
          "Os campos de busca e de data dos filtros (Clientes, Planos, Risartanos, Novidades, Ortodontia, Recebíveis, Relatórios, Planejamento e Empresarial) mantêm o texto e o foco depois de buscar. Os campos de busca ganharam o \"x\" de limpar.",
        papeis: "todos",
        manual: "2.2. A tela de Início",
      },
    ],
  },
  {
    versao: "0.410.0",
    data: "2026-11-10",
    migracao: null,
    titulo: "Lote de correções do backlog: contagens que não mentem, agenda, Riso+ e certificação",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No Início, em Compras e na boia de relatos: quando o sistema não consegue contar o que espera por você, o cartão mostra um traço (—) e a frase \"Não foi possível contar agora\", em vez de um zero que parecia \"nada pendente\".",
        papeis: "todos",
        manual: "2.2. A tela de Início",
      },
      {
        tipo: "correcao",
        texto:
          "O \"Ver agenda\" do agendamento conta os dias e os horários livres pelo calendário do Brasil. Os painéis do Comercial, da Venda direta, do Empresarial e do PPR+ passam a começar \"hoje\" e \"este mês\" à meia-noite daqui (antes, três horas antes).",
        papeis: "todos",
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "A agenda recusa gravar um agendamento cujo profissional responsável não tem a função daquele tipo de compromisso na unidade. A janela já só oferecia quem pode; agora o servidor confere também.",
        papeis: ["receptionist", "sdr", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "Painel do PPR+: \"entrou\" passa a contar a adesão ATIVADA (contrato + 1º pagamento) no período, e a transferência de unidade não conta como entrada nem como saída. É a mesma regra das Metas.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor", "commercial_consultant"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "melhoria",
        texto:
          "Certificação: 59 itens da missão tiveram o \"onde fazer\" reescrito com o nome real do menu, da aba e do botão de hoje (por exemplo: Estoque → Inventário → Abrir contagem).",
        papeis: "todos",
        manual: "Quando você cumpre a missão",
      },
      {
        tipo: "correcao",
        texto:
          "No plano de tratamento, a primeira opção criada já nasce como a principal (estrela). Para trocar, marque outra como principal.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "correcao",
        texto:
          "Administração → Permissões: \"voltar ao padrão\" não desliga mais a entrada de estoque e a requisição de compra da ASB, da TSB e do Coordenador.",
        papeis: [],
        manual: "13b. Para o Admin Master: alterar permissões",
      },
    ],
  },
  {
    versao: "0.409.0",
    data: "2026-11-10",
    migracao: "0374",
    titulo: "A proposta de pagamento fica na negociação; a cobrança nasce no aceite",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Salvar a negociação não cria mais cobranças: o parcelamento fica guardado na própria negociação como proposta. As cobranças nascem no \"Cliente aceitou\". Assim, uma negociação ainda aberta não aparece em Recebíveis, no Fluxo de caixa, nos painéis, nas Metas nem como atraso.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor", "commercial_consultant", "commercial_assistant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "O plano liberado pelo Coordenador passa a dizer \"Liberado para apresentar\" (antes: \"Aprovado\"). Aprovado pelo cliente é o contrato assinado — só então a opção mostra \"Comprada pelo cliente\".",
        papeis: "todos",
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.408.0",
    data: "2026-11-10",
    // Sem migração do CORE: a desta entrega é da Rita (3005, RITA_MIGRATION).
    migracao: null,
    titulo: "Avisos da assistente virtual no sino",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "As Notificações ganharam a categoria Assistente virtual, para os avisos que começam com \"Rita:\": quando a assistente for ligada numa unidade, o Gerente e o Admin Master ficam sabendo se ela parar sozinha (e o que falta), for desligada ou ligada. Hoje ela está desligada em toda a rede, então os avisos ainda não aparecem.",
        papeis: ["unit_manager"],
        manual: "A barra de cima",
      },
    ],
  },
  {
    versao: "0.407.0",
    data: "2026-11-09",
    migracao: "0373",
    titulo: "Venda só conta depois do contrato assinado",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Salvar a negociação não lança mais a venda na DRE: a receita entra no dia em que a venda fecha (contrato assinado e pagamento confirmado). Salvar a negociação de novo também não soma a venda outra vez — antes ela podia aparecer em dobro.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor", "commercial_consultant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "correcao",
        texto:
          "Na ficha do cliente, as parcelas de uma negociação ainda aberta não aparecem mais como cobranças nem ficam \"em atraso\"; e a opção do plano só mostra \"Comprada pelo cliente\" com a venda fechada (antes disso: \"Aceita — aguardando assinatura\").",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.406.0",
    data: "2026-11-09",
    migracao: "0372",
    titulo: "Financeiro: quem lançou e quem deu baixa, no próprio lançamento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Em Contas a pagar cada conta diz quem a lançou, e quem autorizou, recusou ou cancelou, com data e hora. O botão do relógio mostra quem deu cada baixa e o histórico completo do lançamento (o que mudou, antes → depois).",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "Na Conciliação cada linha do extrato diz quem conciliou, quem ignorou ou quem desfez, e quando; as importações dizem quem importou e quem desfez. Cada linha tem o seu Histórico.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "Recebíveis ganhou a coluna Lançada / baixa (quem lançou a parcela e quem deu a última baixa); o relatório de contas pagas ganhou Lançada por e Baixa por; o detalhe da DRE e do Fluxo de caixa diz quem lançou; o Fechamento diz quem reabriu o mês.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "2.4. Recebíveis e inadimplência",
      },
      {
        tipo: "aviso",
        texto:
          "\"pelo sistema\" quer dizer que o lançamento nasceu de uma rotina (taxas da rede, PPR+, Empresarial); \"autor não registrado\" é lançamento antigo, de antes de o sistema guardar quem fez.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.405.0",
    data: "2026-11-09",
    migracao: "0371",
    titulo: "Fornecedores: ficha completa, onde cada um vale, tipos editáveis e histórico",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A ficha do fornecedor ficou completa: razão social, inscrições, WhatsApp, e-mail financeiro, site, endereço, banco, chave PIX, forma e prazo de pagamento e a conta padrão do plano de contas. Nome, CNPJ/CPF, tipo e onde vale são obrigatórios, e a ficha avisa quando o CNPJ já está cadastrado em outro lugar da rede.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "Cada fornecedor vale só para a Franqueadora, para todas as unidades ou para as unidades escolhidas. As listas de Contas a pagar, Estoque (com a nota fiscal) e Bens mostram os que valem na unidade. O Gerente cadastra para as unidades que gerencia; o da rede toda é do Financeiro da Franqueadora.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor", "purchaser"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "A ficha mostra quem cadastrou e quem alterou por último, e a aba Histórico mostra cada mudança (antes → depois) e quando o fornecedor passou a valer ou deixou de valer numa unidade.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "melhoria",
        texto:
          "A lista de tipos de fornecedor cresceu (laboratório, ortodontia, materiais, equipamentos, esterilização, TI, aluguel, água e luz, impostos e outros) e o Financeiro da Franqueadora edita pelo botão Tipos. Em Contas a pagar, escolher o fornecedor já sugere a conta padrão dele.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "correcao",
        texto:
          "Comprador, Coordenador e ASB passaram a enxergar os fornecedores da unidade nas listas de Compras e Estoque (antes a lista vinha vazia para eles).",
        papeis: ["purchaser", "clinical_coordinator", "asb"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.404.0",
    data: "2026-11-09",
    migracao: "0370",
    titulo: "A mensalidade do PPR+ entra no Financeiro, e as taxas da rede valem sobre as mensalidades",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A mensalidade do PPR+ passou a entrar na DRE da unidade (linha \"PPR+ — mensalidades\") no mês de referência, e no fluxo de caixa no dia da baixa — como a mensalidade da Ortodontia.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "aviso",
        texto:
          "Royalty, fundo de propaganda e as demais taxas percentuais da rede passaram a valer também sobre a mensalidade do PPR+ e sobre a mensalidade e a contenção da Ortodontia, na baixa e sobre o valor que entrou. Desfazer a baixa tira a taxa.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff", "finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.403.1",
    data: "2026-11-09",
    migracao: "0369",
    titulo: "Procedimentos: o que a futura assistente virtual pode oferecer",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cada procedimento ganhou o quadro \"Assistente virtual\" (abre pela setinha do cartão) e, quando ela pode oferecer, a etiqueta \"Assistente virtual\" na lista. Só o Admin Master muda: se a assistente pode oferecer, o papel (avaliação de quem é novo, consulta de quem já é cliente, urgência) e o nome que o paciente vê. A \"Consulta odontológica inicial\" e a \"Consulta odontológica\" já vêm marcadas; as duas urgências a assistente reconhece e passa para a equipe.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.403.0",
    data: "2026-11-09",
    migracao: "0368",
    titulo: "Horário por dia da semana, feriados da unidade e os dados públicos de cada unidade",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Configurar agenda ganhou o cartão \"Horário por dia da semana\": cada dia com o seu horário e o seu almoço (sábado diferente, por exemplo). A unidade segue o padrão da rede até salvar o dela. Por enquanto a agenda da equipe continua usando o horário do primeiro cartão; este é o horário que a futura assistente virtual vai informar aos pacientes.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Configurar agenda ganhou \"Feriados da unidade\": os próximos 12 meses, com os nacionais já cadastrados, e os botões \"Vai atender\" e \"Não vai\". O Gerente também cadastra os feriados do estado e da cidade da unidade. A decisão vale para a agenda da equipe naquele dia.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "Administração → Clínicas ganhou o botão \"Dados públicos\" em cada unidade: nome público, link do mapa, ponto de referência, estacionamento, acessibilidade, WhatsApp, idade mínima para atender criança e as cidades e bairros atendidos.",
        papeis: [],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.402.0",
    data: "2026-11-04",
    migracao: "0367",
    titulo: "Relato → Backlog: o relato vira item do backlog, ou se liga a um que já existe",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na tela de um relato (e na barra quando vários estão escolhidos), o Admin Master tem o botão Enviar para o backlog: abre já preenchido pelo relato — título, o texto sem o nome de quem relatou, categoria pelo tipo e prioridade pela gravidade — para revisar e gravar; ou liga a um item que já existe. O relato passa a Em análise e mostra a que item está ligado; o item mostra os relatos e, quando resolvido, avisa que eles esperam resposta.",
        papeis: [],
        manual: "15.2. Problemas",
      },
    ],
  },
  {
    versao: "0.401.1",
    data: "2026-11-04",
    migracao: null,
    titulo: "Documento já assinado por todos não sai de novo sem motivo",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Mandar de novo um documento que o cliente já assinou e que já foi concluído agora é bloqueado: a janela mostra quem assinou e quando e oferece abrir o pacote. Antes bastava um clique em \"Enviar mesmo assim\" e o cliente assinava o mesmo documento duas vezes. Se for mesmo um documento novo, o Gerente da unidade ou o Admin escreve o motivo e envia; o motivo fica na história do pacote novo. Vale para o paciente e para o Empresarial.",
        papeis: "todos",
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
    ],
  },
  {
    versao: "0.401.0",
    data: "2026-11-04",
    migracao: "0366",
    titulo: "Backlog: escolher vários itens e preparar o pedido para resolver",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No Backlog, cada item tem uma caixa de escolha. Com um ou vários escolhidos, a barra do rodapé prepara o pedido para resolver (o texto completo dos itens, para revisar e colar numa sessão do Claude Code — ao copiar, os abertos passam a Em andamento) e muda a prioridade ou a categoria de todos de uma vez.",
        papeis: [],
        manual: "13e. Para o Admin Master: o Backlog (0.400.0)",
      },
    ],
  },
  {
    versao: "0.400.1",
    data: "2026-11-04",
    migracao: null,
    titulo: "Relatar um problema não apaga mais o que você escreveu quando dá erro",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Se o relato não puder ser registrado, o que você escreveu continua no formulário — antes os campos eram apagados junto com o aviso de erro. Vale também para responder, acrescentar informação e \"Não resolveu\" na conversa do relato.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "correcao",
        texto:
          "O Financeiro da Franqueadora voltou a conseguir relatar com uma unidade escolhida no seletor: o relato fica registrado na Franqueadora, com a tela onde o problema aconteceu.",
        papeis: ["finance_franchisor"],
        manual: "9.4. Como relatar um problema",
      },
    ],
  },
  {
    versao: "0.400.0",
    data: "2026-11-04",
    migracao: "0366",
    titulo: "Administração → Backlog: a lista viva do que está aberto e do que já foi resolvido",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Nova tela Administração → Backlog, só para o Admin Master: quantos itens estão em aberto, quantos foram resolvidos e quantos aguardam você; filtros por categoria, prioridade, módulo e situação; cada item com o detalhe, a classificação e a linha do tempo. As categorias se criam e se renomeiam pela própria tela.",
        papeis: [],
        manual: "13e. Para o Admin Master: o Backlog (0.400.0)",
      },
    ],
  },
  {
    versao: "0.399.0",
    data: "2026-11-04",
    migracao: "0366",
    titulo: "O backlog do sistema passou a morar no banco",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "A lista de pendências do sistema (o backlog: defeitos, melhorias, decisões em aberto) deixou de ser um arquivo e passou a ficar no banco, com categoria, prioridade e a história de cada item. É a base da tela Administração → Backlog, que vem na próxima entrega, só para o Admin Master. Nada muda para a equipe.",
        papeis: [],
      },
    ],
  },
  {
    versao: "0.398.0",
    data: "2026-11-04",
    migracao: "0365",
    titulo: "Metas: ortodontia, PPR+ e a receita bruta em linhas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Novos indicadores de meta no grupo Ortodontia: novos casos (do Coordenador que indicou), pacientes em tratamento, finalizados no prazo, receita de ortodontia (procedimentos + mensalidades), % da receita bruta e inadimplência.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee", "clinical_coordinator"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Grupo PPR+ nas metas: receita das mensalidades, % da receita bruta e inadimplência das mensalidades — junto com adesões, cancelamentos e vidas, que mudaram para este grupo.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Receita bruta da unidade em linhas: procedimentos particular, procedimentos Empresarial (pelo vínculo no dia do recebimento), ortodontia e PPR+, mais a linha à parte de tudo o que os clientes do Empresarial pagaram. A ficha da meta mostra a composição.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "aviso",
        texto:
          "A especialidade Ortodontia ganhou o selo \"usada pelas Metas\": renomear ou excluir mostra um aviso com o que para de achar os procedimentos de ortodontia.",
        papeis: ["franchisor_staff", "planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.397.1",
    data: "2026-11-04",
    migracao: null,
    titulo: "O aviso de documento repetido diz quando o cliente já assinou",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Ao tentar mandar de novo um documento que o paciente (ou a empresa) já assinou e que só espera a Risarte ou as testemunhas, a janela não diz mais \"ainda não foi assinado\": mostra quem assinou e quando, quem falta, e oferece \"Abrir o pacote\" (e \"Assinar agora\", quando quem falta é você). Cancelar continua possível, mas como \"Cancelar mesmo assim\", com uma segunda confirmação avisando que o cliente terá de assinar de novo.",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
    ],
  },
  {
    versao: "0.397.0",
    data: "2026-11-04",
    migracao: "0365",
    titulo: "A Auditoria já sabe reconhecer a Rita, a futura assistente virtual de atendimento",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "A Auditoria ganhou um terceiro autor além das pessoas e do Sistema: \"Rita (assistente virtual)\", a assistente de atendimento pelo WhatsApp que está sendo preparada. Ela ainda não fala com ninguém e não grava nada; quando começar, tudo o que ela fizer aparecerá com o nome dela, nunca como \"Sistema\". Ela não aparece na lista de Risartanos nem conta como pessoa no Chat.",
        papeis: [],
        manual: "13c. Para o Admin Master: a Auditoria",
      },
    ],
  },
  {
    versao: "0.396.0",
    data: "2026-11-04",
    migracao: "0364",
    titulo: "Agenda sem furo: trava de verdade ao agendar, sala conferida pelo banco e a lista de horários no calendário certo",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A lista de \"Próximos horários disponíveis\" da janela de agendamento passou a seguir o calendário brasileiro. O servidor roda em outro fuso e conferia o dia da semana do dia SEGUINTE ao que oferecia: podia sugerir domingo às 08:00 numa unidade fechada no fim de semana e pular a sexta.",
        papeis: ["receptionist", "sdr", "unit_manager", "clinical_coordinator", "dentist", "commercial_consultant"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "Dois agendamentos gravados no mesmo instante para o mesmo profissional, a mesma sala ou o mesmo cliente não passam mais os dois: o banco faz o segundo esperar o primeiro e recusa o choque de horário.",
        papeis: ["receptionist", "sdr", "unit_manager", "clinical_coordinator", "dentist", "commercial_consultant"],
      },
      {
        tipo: "novidade",
        texto:
          "Sala ocupada agora é recusada pelo próprio banco, não só pela tela: \"Esta sala já está ocupada neste horário\". Urgência e emergência continuam encaixando.",
        papeis: ["receptionist", "sdr", "unit_manager", "clinical_coordinator", "dentist", "commercial_consultant"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "aviso",
        texto:
          "A comissão (repasse) de cada procedimento saiu da tabela do catálogo e foi para uma tabela própria, que só o Admin Master, o Dentista Planner e o Financeiro da Franqueadora enxergam. Nenhuma tela muda e os valores são os mesmos; quem não deve ver não consegue mais ler pela API.",
        papeis: ["planner_dentist", "finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.395.0",
    data: "2026-11-04",
    migracao: "0363",
    titulo: "Indica +Risos: o presente de boas-vindas na negociação e o prêmio da equipe em Riso Coins",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cliente que chegou por indicação do Indica +Risos: o painel da negociação mostra o presente de boas-vindas (10%, válido 60 dias depois da avaliação) com o botão Aplicar. Ele sai do total por fora do limite de desconto, vale uma vez e só no primeiro tratamento.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "aviso",
        texto:
          "Depois de aplicar ou tirar o presente, salve a negociação de novo para as parcelas acompanharem o total.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "Indica +Risos → Equipe: o prêmio individual por indicação convertida agora é em Riso Coins, dividido entre quem pediu e quem fechou. Começa desligado; a franqueadora define o valor em Configurações → Equipe (metas).",
        papeis: ["unit_manager", "receptionist", "sdr", "commercial_consultant"],
      },
    ],
  },
  {
    versao: "0.394.0",
    data: "2026-11-04",
    migracao: "0361",
    titulo: "Não dá mais para mandar assinar duas vezes o mesmo documento",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Se o mesmo documento já está aguardando assinatura para o paciente (ou a empresa), a janela de envio não deixa mandar de novo: mostra o pacote aberto e oferece \"Cancelar o anterior e enviar este\" — os links antigos param de funcionar antes do novo sair.",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
      {
        tipo: "novidade",
        texto:
          "Se o mesmo documento já foi assinado antes, a janela avisa (com o número e a data) e só segue com \"Enviar mesmo assim\" — para um contrato novo de outro tratamento, por exemplo.",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
    ],
  },
  {
    versao: "0.393.0",
    data: "2026-11-04",
    migracao: "0360",
    titulo: "Cancelar o tratamento venda por venda (plano original e complementos)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na aba Plano, cada venda do cliente tem o seu botão de cancelamento: Cancelar · Plano original e Cancelar · Complemento 1 (2, 3…), cada uma com o seu termo e o seu acerto.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "aviso",
        texto:
          "Se o cliente segue em tratamento com outra venda, cancelar uma delas não muda a fase nem pede o destino: o cliente continua na Fase 5. Cancelar o plano original não cancela o complemento.",
        papeis: ["unit_manager", "clinical_coordinator", "receptionist"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.392.1",
    data: "2026-11-04",
    migracao: "0359",
    titulo: "Assinatura digital testada de verdade: o envio não volta mais a rascunho",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Um documento enviado para assinatura podia aparecer como \"Rascunho\" logo depois do envio, sem deixar cancelar nem reenviar — acontecia quando a ZapSign respondia no mesmo instante. Agora o envio fica sempre como \"Enviado\".",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
      {
        tipo: "aviso",
        texto:
          "Ao cancelar um envio, avise o paciente: a ZapSign mostra a quem abrir o link cancelado que o documento foi \"recusado\". E confira antes de enviar se não há um pacote aberto com o mesmo documento — o sistema deixa enviar de novo.",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.4. O detalhe do pacote: visualizar, baixar, reenviar e cancelar (0.376.0)",
      },
    ],
  },
  {
    versao: "0.392.0",
    data: "2026-11-03",
    migracao: "0358",
    titulo: "A venda do plano complementar gera as sessões dele",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Fechada a venda do plano complementar, as sessões dele nascem na hora, só dos itens comprados, e aparecem na ficha como Complemento 1 (2, 3…), ao lado das sessões do plano original.",
        papeis: ["receptionist", "clinical_coordinator", "dentist", "commercial_consultant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "correcao",
        texto:
          "O botão Abrir plano complementar passou a reconhecer o plano vendido pela negociação aceita: antes, plano vendido sem a situação marcada à mão aparecia como \"sem plano vendido\".",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.391.0",
    data: "2026-11-03",
    migracao: "0357",
    titulo: "O Consultor apresenta, negocia e fecha o plano complementar",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O quadro do Comercial ganhou a coluna Complementos: o cartão abre o cockpit no modo complemento, com apresentação, negociação e fechamento só do plano complementar. O cliente segue em tratamento e a venda original continua valendo.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "O plano complementar tem a apresentação própria (Meet, gravação e resumo), que vai no contrato dele. A apresentação da venda original não muda.",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "aviso",
        texto:
          "Aprovado o plano complementar, o Consultor recebe \"Plano complementar para apresentar\"; fechada a venda dele, a Recepção recebe \"Complemento fechado — agendar\".",
        papeis: ["commercial_consultant", "receptionist", "clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.390.0",
    data: "2026-11-03",
    migracao: "0356",
    titulo: "O Consultor RisLife trabalha só nas empresas dele e assina o contrato de adesão",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "O Consultor RisLife passou a ver só as empresas e os leads em que é o consultor responsável, e o Painel do Empresarial com os números só delas. Lead sem responsável fica com o gestor do programa até alguém ser escolhido.",
        papeis: ["rislife_consultant", "franchisor_staff"],
        manual: "4.3. Ficha de cada papel",
      },
      {
        tipo: "novidade",
        texto:
          "Na ficha da empresa, Titulares → Benefícios e economia mostra ao Consultor RisLife o uso do programa: quem já virou cliente, atendimentos, faltas e os usos do benefício, sem dado clínico.",
        papeis: ["rislife_consultant"],
      },
      {
        tipo: "aviso",
        texto:
          "O contrato de adesão passou a ser assinado pela Risarte pelo consultor responsável pela empresa, e o texto o cita com os dados da ficha de Risartano dele. Sem consultor responsável, assina quem envia.",
        papeis: ["rislife_consultant", "franchisor_staff"],
        manual: "4.3. Ficha de cada papel",
      },
      {
        tipo: "novidade",
        texto:
          "A ficha do Risartano ganhou RG e Nacionalidade, que vão no contrato de adesão quando é essa pessoa quem assina pela Risarte.",
        papeis: ["unit_manager", "franchisor_staff", "franchisee"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.389.0",
    data: "2026-11-03",
    migracao: "0355",
    titulo: "Plano complementar para o cliente em tratamento (abrir, montar e aprovar)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O Coordenador Clínico pode abrir um plano complementar para o cliente em tratamento, com as informações clínicas: o cliente não muda de fase e o plano vendido continua valendo. O Planner monta, e o Coordenador aprova.",
        papeis: ["clinical_coordinator", "planner_dentist"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "A aba Plano mostra o plano vendido e os complementos numa faixa violeta, e o cartão da Jornada ganha a etiqueta do complemento com a situação.",
        papeis: ["clinical_coordinator", "planner_dentist", "unit_manager", "receptionist", "commercial_consultant"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "aviso",
        texto:
          "A apresentação do complemento ao cliente pelo Consultor e as sessões dele chegam nas próximas versões.",
        papeis: ["commercial_consultant", "clinical_coordinator"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.388.1",
    data: "2026-11-03",
    migracao: null,
    titulo: "Os avisos automáticos do ASAAS e da ZapSign só entram com o segredo certo",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O receptor dos avisos de pagamento do ASAAS (Empresarial) passou a recusar qualquer chamada enquanto o segredo não estiver cadastrado — antes, sem o segredo, ele aceitava tudo. Ele ainda não está publicado: quando for, a ordem é cadastrar o segredo, publicar e só então informar o endereço ao ASAAS. Nada muda nas telas.",
        papeis: ["finance_franchisor", "franchisor_staff", "rislife_consultant"],
      },
      {
        tipo: "melhoria",
        texto:
          "Os receptores de avisos do ASAAS e da ZapSign conferem o segredo de um jeito que não deixa pistas pelo tempo de resposta. Nada muda para quem usa o sistema.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.388.0",
    data: "2026-11-03",
    migracao: "0354",
    titulo: "Depois de uma venda cancelada, o cliente compra de novo por uma versão nova do plano",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Devolver ao Planejamento não reabre mais o plano da venda cancelada: ele fica guardado como registro do que foi vendido, e o Planner recebe o aviso para criar uma versão nova.",
        papeis: ["commercial_consultant", "planner_dentist"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "O plano e a negociação mostram o aviso \"Este cliente teve uma venda cancelada\", com a venda, a data e o motivo. O plano da venda cancelada mostra \"A venda deste plano foi cancelada\".",
        papeis: ["planner_dentist", "clinical_coordinator", "commercial_consultant", "unit_manager"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "aviso",
        texto:
          "Enviar ao Comercial recusa o plano da venda cancelada. Para vender de novo, crie uma nova versão, aprove e envie a versão nova.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.387.0",
    data: "2026-11-03",
    migracao: "0353",
    titulo: "O Consultor RisLife trabalha só no Empresarial e não vê paciente",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "O Consultor RisLife deixou de ver os pacientes das unidades: cadastro, agenda, atendimento, prontuário, planos, negociações e o resumo da apresentação. Ele vende o programa às empresas e acompanha o uso pelos relatórios do Empresarial. O chat e a lista da equipe continuam como antes.",
        papeis: ["rislife_consultant"],
        manual: "4.3. Ficha de cada papel",
      },
      {
        tipo: "melhoria",
        texto:
          "No treino, as contas de teste ganharam ficha de Risartano com CPF de teste, e dá para ensaiar o contrato de adesão com testemunhas sem usar os dados de ninguém da equipe.",
        papeis: ["unit_manager", "finance_franchisor", "rislife_consultant"],
      },
    ],
  },
  {
    versao: "0.386.0",
    data: "2026-11-03",
    migracao: "0352",
    titulo: "O repasse do dentista sai por procedimento concluído, não por sessão",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O repasse ao dentista passou a contar por procedimento: um procedimento de 3 sessões entra no repasse uma vez, quando a última sessão termina. Antes, cada sessão concluída lançava o valor inteiro da tabela.",
        papeis: ["dentist", "planner_dentist", "clinical_coordinator", "unit_manager", "finance_franchisor"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "aviso",
        texto:
          "Sessão de revisão não gera repasse, e um procedimento refeito não é pago de novo. O repasse vai para quem concluiu a última sessão do procedimento.",
        papeis: ["dentist", "unit_manager", "finance_franchisor"],
        manual: "6.4. Dentista (executor)",
      },
    ],
  },
  {
    versao: "0.385.0",
    data: "2026-11-03",
    migracao: "0351",
    titulo: "A TSB cuida do material como a ASB, e a missão das duas é a mesma",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A TSB passou a poder montar e enviar a lista de compras, dar entrada no estoque, acertar o saldo e fazer o inventário da unidade, como a ASB. Nota de compra e recebimento de pedido continuam com o Gerente.",
        papeis: ["tsb", "unit_manager"],
        manual: "TSB e ASB",
      },
      {
        tipo: "melhoria",
        texto:
          "A missão de certificação da TSB passou a ser a mesma da ASB: material, lista de compras e pedido de indicação. Saíram as seis ações de atendimento que o sistema nunca a deixou fazer.",
        papeis: ["tsb"],
        manual: "O portão: por que o sistema real começa fechado",
      },
      {
        tipo: "melhoria",
        texto:
          "A missão da Recepção não oferece mais preencher anamnese nem chamar o paciente. A anamnese continua na missão do Coordenador, em Anamneses clínicas.",
        papeis: ["receptionist", "clinical_coordinator"],
        manual: "O portão: por que o sistema real começa fechado",
      },
    ],
  },
  {
    versao: "0.384.0",
    data: "2026-11-03",
    migracao: "0350",
    titulo: "Documentos assinados pelo cliente saem com a razão social da unidade e sem o logotipo",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O cadastro da unidade (Administração → Clínicas → Editar) ganhou o campo Razão social. É ela que vai como empresa contratada no contrato, no termo de consentimento, no orçamento aprovado e na autorização de imagem, e na capa e no rodapé de cada página.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "13d.2",
      },
      {
        tipo: "aviso",
        texto:
          "Unidade sem razão social cadastrada não envia documento para assinatura: o sistema diz o que falta e onde cadastrar. O orçamento impresso mostra um aviso amarelo na tela.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "13d.1",
      },
      {
        tipo: "melhoria",
        texto: "A capa do pacote de assinatura não leva mais o logotipo da Risarte; traz a razão social e o CNPJ de quem emite.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "13d.1",
      },
    ],
  },
  {
    versao: "0.383.0",
    data: "2026-11-03",
    migracao: "0349",
    titulo: "O contrato de prestação de serviços ganhou o texto padrão da rede",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O contrato de prestação de serviços enviado para assinatura passou a ter o texto padrão da rede (14 cláusulas), revisado a partir do contrato que as unidades já usavam. Os dados do cliente e da unidade entram sozinhos. O PDF deixou de sair com a marca \"TEXTO PROVISÓRIO\".",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "13d.2",
      },
      {
        tipo: "novidade",
        texto:
          "O contrato tem uma cláusula sobre os registros da apresentação e da negociação (anotações, gravação, transcrição ou resumo), que a unidade pode usar quando for preciso.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "13d.2",
      },
      {
        tipo: "melhoria",
        texto:
          "O contrato pode ser enviado sem o resumo da apresentação, para quando é assinado na hora da negociação. Se o resumo já estiver escrito, ele aparece no contrato. Se não estiver, o contrato diz que ele não estava registrado na data da assinatura. O aceite do cliente continua exigindo o resumo.",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5",
      },
      {
        tipo: "correcao",
        texto:
          "No PDF dos documentos para assinatura, a última linha de cada parágrafo saía espalhada pela largura da página. Agora ela fica alinhada à esquerda.",
        papeis: "todos",
        manual: "13d.2",
      },
    ],
  },
  {
    versao: "0.382.1",
    data: "2026-11-03",
    migracao: "0348",
    titulo: "Cockpit do Consultor: o registro da apresentação só aparece antes da venda",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Cliente que já aceitou a negociação continuava aparecendo no cockpit com \"Sem apresentação marcada\", \"Registrar acontecimento\" e \"Pedir agendamento\", mesmo com o contrato assinado. Agora o cockpit segue a coluna do quadro do funil: o registro da apresentação só aparece enquanto o cliente está em \"A apresentar\".",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5",
      },
    ],
  },
  {
    versao: "0.382.0",
    data: "2026-11-03",
    migracao: "0348",
    titulo: "Cockpit do Consultor: o caminho da venda, as assinaturas e o resumo obrigatório",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O cockpit do caso no Comercial ficou em abas (Apresentação, Negociação, Fechamento, Cliente) e abre na etapa da vez. No alto, o Próximo passo diz o que fazer agora, e o caminho da venda mostra as quatro etapas: apresentação, negociação e aceite, contrato e pagamento. O quadro \"Situação financeira — Em breve\" saiu.",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5",
      },
      {
        tipo: "novidade",
        texto:
          "A aba Fechamento mostra o contrato enviado pela assinatura digital: quem já assinou (com dia e hora) e quem falta, e se atualiza sozinha. Quando todos assinam, \"Contrato assinado\" continua marcando sozinho.",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5",
      },
      {
        tipo: "melhoria",
        texto:
          "O resumo da apresentação passou a ser obrigatório: sem ele, o aceite do cliente não é registrado e o contrato não é enviado para assinatura. Ele agora vai de fato no contrato (campo {{apresentacao_resumo}}, já no fim da Cláusula 1ª do contrato provisório). Depois do aceite, pode ser corrigido, mas não apagado.",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5",
      },
    ],
  },
  {
    versao: "0.381.0",
    data: "2026-11-02",
    migracao: "0347",
    titulo: "Assinatura digital — sétima etapa: o painel e os relatórios",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O menu Assinaturas abre no painel: enviados, assinados, faltam assinar, recusados, vencidos e cancelados no período, o tempo de resposta do cliente e o consumo do plano. Cada número abre a lista dos pacotes, com o link para o pacote e para a negociação de origem.",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.7",
      },
      {
        tipo: "novidade",
        texto:
          "Assinaturas → Relatórios baixa o mesmo que o painel mostra em PDF (com a identidade da Risarte) ou em planilha Excel, por pacote ou por documento. No dia 1º, o relatório do mês anterior vai por e-mail para quem estiver em Configurações → Relatório mensal.",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.7",
      },
      {
        tipo: "correcao",
        texto:
          "O envio para assinatura pelo funil e pela ficha da empresa do Empresarial podia falhar no sistema publicado ao montar o PDF. Corrigido antes de alguém usar (a produção ainda não tinha a ZapSign ligada).",
        papeis: ["rislife_consultant", "finance_franchisor", "franchisor_staff"],
        manual: "13d.5",
      },
    ],
  },
  {
    versao: "0.380.0",
    data: "2026-11-02",
    migracao: "0346",
    titulo: "Assinatura digital — sexta etapa: lembretes, vencimento e consumo do plano, sozinhos",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quem enviou um documento para assinatura recebe no sino o aviso \"Cliente ainda não assinou\" nos dias configurados (padrão: 2 e 5 dias depois do envio), com o link do pacote. O sistema não manda nada ao cliente sozinho: você decide se reenvia.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager",
        ],
        manual: "13d.6",
      },
      {
        tipo: "novidade",
        texto:
          "O pacote que passou do prazo sem todas as assinaturas vira Expirado sozinho, e quem enviou recebe o aviso \"Link de assinatura venceu\". De hora em hora o sistema também confere na ZapSign o pacote sem notícia: uma assinatura cujo aviso se perdeu aparece mesmo assim.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
        manual: "13d.6",
      },
      {
        tipo: "novidade",
        texto:
          "Com o limite do mês da ZapSign cadastrado em Assinaturas → Configurações, os Admin Master recebem aviso no sino e por e-mail ao passar de 80% e ao chegar a 100%. A mesma tela mostra quando cada rotina rodou, o consumo do mês e quantos e-mails esperam na fila.",
        papeis: [],
        manual: "13d.6",
      },
    ],
  },
  {
    versao: "0.379.0",
    data: "2026-11-02",
    migracao: null,
    titulo: "Empresarial: contrato para assinatura pela aba Envio e selos, e vários documentos num pacote só",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No funil do Empresarial, a aba Envio e selos ganhou o cartão Contrato por assinatura digital, com o botão Enviar para assinatura e os pacotes enviados. O envio pela ZapSign entra sozinho na lista de envios da aba, sem mudar a fase.",
        papeis: ["rislife_consultant", "finance_franchisor", "franchisor_staff"],
        manual: "13d.5",
      },
      {
        tipo: "novidade",
        texto:
          "Na janela de assinatura da empresa, o passo Documentos do pacote junta o contrato de adesão com PDFs do computador e com os PDFs já guardados na aba Documentos da empresa, na ordem que você escolher (setas para subir e descer). Tudo vira um documento só na ZapSign, com capa e índice, e cada pessoa assina uma vez.",
        papeis: ["rislife_consultant", "finance_franchisor", "franchisor_staff"],
        manual: "13d.5",
      },
    ],
  },
  {
    versao: "0.378.0",
    data: "2026-11-02",
    migracao: "0345",
    titulo: "Assinatura digital — quinta etapa: o contrato de adesão do Empresarial",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na tela do contrato do funil do Empresarial, o botão Enviar para assinatura manda o contrato de adesão (com o Anexo I) para a ZapSign, montado com a proposta salva. Campo em branco no contrato impede o envio; os avisos em âmbar pedem a confirmação de que foram lidos. Assina primeiro o responsável da empresa, depois as testemunhas e por último a Risarte.",
        papeis: ["rislife_consultant", "finance_franchisor", "franchisor_staff"],
        manual: "13d.5",
      },
      {
        tipo: "novidade",
        texto:
          "Na ficha da empresa, a aba Contratos tem o mesmo botão, para aditivos e outros PDFs (e para o contrato de adesão, se a empresa veio do funil). Os pacotes da empresa aparecem nas abas Contratos e Documentos, com Visualizar, Baixar, Reenviar, Cancelar e Detalhe. Os botões antigos Enviar e Marcar assinado da aba Contratos saíram.",
        papeis: ["rislife_consultant", "finance_franchisor", "franchisor_staff"],
        manual: "13d.5",
      },
      {
        tipo: "novidade",
        texto:
          "Quando todos assinam o contrato de adesão, o selo Contrato assinado do funil se marca sozinho, com uma anotação no histórico do lead. O botão manual continua para o contrato assinado fora do sistema.",
        papeis: ["rislife_consultant", "finance_franchisor", "franchisor_staff"],
        manual: "13d.5",
      },
      {
        tipo: "correcao",
        texto:
          "No PDF para assinatura, números com hífen ou dois-pontos (CPF, CEP, horários) podiam sair com um espaço a mais, como \"0003- 28\". Os pacotes novos saem certos; os já enviados não mudam.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
        manual: "13d.5",
      },
    ],
  },
  {
    versao: "0.377.0",
    data: "2026-11-02",
    migracao: null,
    titulo: "CPF inválido: o cadastro avisa na hora e a ficha lembra até corrigir",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Ao digitar um CPF cujos dígitos não conferem (no cliente, no responsável ou no Risartano), aparece um aviso em âmbar embaixo do campo. Dá para salvar mesmo assim, mas vale conferir com o documento: com CPF inválido, o envio para assinatura digital fica bloqueado.",
        papeis: "todos",
        manual: "6.1",
      },
      {
        tipo: "novidade",
        texto:
          "A ficha do cliente com CPF inválido (dele ou de um responsável) mostra a linha \"CPF inválido no cadastro\" no painel Precisa de atenção, com o botão Corrigir. O aviso sai sozinho quando o CPF certo é salvo.",
        papeis: "todos",
        manual: "6.1",
      },
    ],
  },
  {
    versao: "0.376.1",
    data: "2026-11-02",
    migracao: null,
    titulo: "Assinatura digital: as letras do PDF aparecem certas em qualquer leitor",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O PDF enviado para assinatura podia aparecer com quadradinhos no lugar das letras em alguns leitores de PDF (possivelmente na própria tela da ZapSign). Os pacotes novos levam a fonte completa e abrem certos; o arquivo fica um pouco maior (cerca de 2 MB num pacote com capa e cinco documentos). Os pacotes já enviados não mudam.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
      },
    ],
  },
  {
    versao: "0.376.0",
    data: "2026-11-02",
    migracao: "0344",
    titulo: "Assinatura digital (ZapSign) — quarta etapa: abrir, baixar, reenviar e cancelar cada pacote",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cada pacote enviado para assinatura tem uma página própria (Assinaturas → Pacotes enviados, ou Detalhe na aba Documentos da ficha): a etapa em que está (cliente → testemunhas → Risarte), quem assinou e quando, os documentos com a página de cada um e o que aconteceu com ele.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
        manual: "13d.4",
      },
      {
        tipo: "novidade",
        texto:
          "Visualizar abre o PDF dentro do sistema, também no celular: páginas, zoom, o índice que pula para cada documento e quem já assinou ao lado. Enquanto falta alguém, mostra o PDF enviado; depois que todos assinam, o assinado.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
        manual: "13d.4",
      },
      {
        tipo: "novidade",
        texto:
          "Baixar assinado (o PDF com as assinaturas) e Baixar cópia de um documento só — a cópia sai do PDF original com a faixa \"CÓPIA — não assinada digitalmente\" em todas as páginas. Cada visualização e cada download ficam registrados na Auditoria.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
        manual: "13d.4",
      },
      {
        tipo: "novidade",
        texto:
          "Reenviar mostra quem ainda falta assinar, com o link e a mensagem padrão para mandar de novo pelo WhatsApp ou copiar; o sistema anota quando cada pessoa foi lembrada. Cancelar pede o motivo e cancela também na ZapSign (o link para de funcionar). Pacote assinado não pode ser cancelado.",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.4",
      },
      {
        tipo: "novidade",
        texto:
          "Pacote recusado, vencido ou cancelado ganhou Reenviar como novo pacote: os mesmos documentos e as mesmas pessoas, com prazo novo, sem preencher tudo de novo.",
        papeis: ["commercial_consultant", "rislife_consultant", "commercial_assistant", "finance_franchisor", "unit_manager"],
        manual: "13d.4",
      },
    ],
  },
  {
    versao: "0.375.1",
    data: "2026-11-02",
    migracao: null,
    titulo: "No treino, um CPF de teste que a assinatura aceita",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No ambiente de treino, o cadastro do cliente e o do responsável ganharam o link Gerar CPF de teste, que preenche um CPF válido para testar a assinatura digital com pacientes fictícios. No sistema real nada muda: o CPF continua sendo conferido.",
        papeis: "todos",
        manual: "2.6",
      },
    ],
  },
  {
    versao: "0.375.0",
    data: "2026-10-31",
    migracao: "0343",
    titulo: "Assinatura digital (ZapSign) — terceira etapa: o sistema fica sabendo quem assinou",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quando alguém assina, recusa ou o link vence, a situação do pacote muda sozinha na ficha (Enviado → Parcialmente assinado → Assinado; Recusado; Expirado), com quem assinou e quando. A tela atualiza sem recarregar.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
        manual: "13d",
      },
      {
        tipo: "novidade",
        texto:
          "Minhas assinaturas pendentes (menu Assinaturas, ou o cartão no Início): quem foi escolhido como testemunha ou representante da Risarte vê o que espera a sua assinatura e assina ali mesmo — só quando chega a vez. O sino avisa na hora em que a vez chega, e quem enviou é avisado quando o pacote conclui, é recusado ou vence.",
        papeis: "todos",
        manual: "13d",
      },
      {
        tipo: "novidade",
        texto:
          "Pacote com contrato ou orçamento aprovado, ligado a uma negociação aceita: quando todos assinam, o passo Contrato assinado do fechamento é marcado sozinho, com o aviso \"marcado pela assinatura digital\". A marcação manual continua existindo.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "13d",
      },
      {
        tipo: "aviso",
        texto:
          "O PDF assinado é guardado no cofre do sistema assim que o pacote conclui; a cópia por e-mail ao paciente só sai quando o serviço de e-mail estiver cadastrado (até lá fica na fila, e o WhatsApp continua sendo o caminho).",
        papeis: [],
        manual: "13d",
      },
    ],
  },
  {
    versao: "0.374.0",
    data: "2026-10-31",
    migracao: "0342",
    titulo: "Assinatura digital (ZapSign) — segunda etapa: enviar documentos ao paciente",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Botão Enviar para assinatura na ficha do paciente (cabeçalho e aba Documentos), no painel de fechamento da apresentação e na aba Plano do plano aprovado. A janela tem três passos: o que vai no pacote (kit, modelos e PDFs avulsos), quem assina (o paciente ou o responsável legal, as testemunhas e quem assina pela Risarte) e a pré-visualização do PDF antes de enviar. Depois, para cada pessoa, o link pelo WhatsApp, para copiar ou para assinar ali mesmo.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager",
        ],
        manual: "13d",
      },
      {
        tipo: "novidade",
        texto:
          "A aba Documentos da ficha ganhou o bloco Assinaturas digitais: cada pacote enviado, a situação, até quando o link vale e quem já assinou. Por enquanto a situação só muda quando a próxima etapa trouxer o retorno da ZapSign.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
        manual: "13d",
      },
      {
        tipo: "novidade",
        texto:
          "Assinaturas → Configurações → Modelos (só o Admin Master): cinco modelos prontos — contrato de prestação, consentimento (TCLE), orçamento aprovado, autorização de imagem e adesão empresarial — com texto provisório que sai com a marca d'água TEXTO PROVISÓRIO até ser trocado pelo texto do jurídico. A tela edita o texto, os campos preenchidos sozinhos, as testemunhas e quem assina pela Risarte.",
        papeis: [],
        manual: "13d",
      },
      {
        tipo: "melhoria",
        texto:
          "O cadastro do responsável legal ganhou o campo E-mail: quando o paciente é menor, é o responsável que assina, e o link precisa de telefone ou e-mail dele.",
        papeis: ["receptionist", "unit_manager", "clinical_coordinator"],
        manual: "13d",
      },
    ],
  },
  {
    versao: "0.373.0",
    data: "2026-10-31",
    migracao: "0341",
    titulo: "Assinatura digital (ZapSign) — primeira etapa: menu, permissões e configurações",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Entrou o menu Assinaturas, por enquanto só com o aviso de módulo em construção: contratos, TCLE, orçamentos aprovados e autorizações de imagem vão poder ser assinados pelo celular, com validade jurídica. Nenhum documento é enviado ainda — o botão de enviar, o acompanhamento e o painel chegam nas próximas etapas.",
        papeis: [
          "commercial_consultant", "rislife_consultant", "commercial_assistant",
          "finance_franchisor", "unit_manager", "clinical_coordinator",
        ],
        manual: "13d",
      },
      {
        tipo: "novidade",
        texto:
          "Administração → Permissões ganhou o grupo Assinaturas digitais, com oito permissões. Neste módulo, ligar uma função na tela libera de verdade também no banco (e desligar fecha): não precisa de mudança de programa para dar o módulo a uma função nova.",
        papeis: [],
        manual: "13b",
      },
      {
        tipo: "novidade",
        texto:
          "A tela Assinaturas → Configurações (só o Admin Master) define os prazos do link, o valor de corte da autenticação com selfie e código, os dias de lembrete, o plano da ZapSign com o percentual de alerta, a mensagem que vai com o link e quem recebe o relatório mensal.",
        papeis: [],
        manual: "13d",
      },
    ],
  },
  {
    versao: "0.372.0",
    data: "2026-10-31",
    migracao: "0339",
    titulo: "A prioridade dos procedimentos em um clique, e obrigatória no envio",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A nova lista Prioridades reúne os procedimentos do plano: um clique em Alta, Média ou Baixa preenche as três notas, sem esperar a tela recarregar. Quem quiser ajusta Gravidade, Urgência e Tendência. O mesmo procedimento ainda sem nota recebe a mesma, com a marca Repetida.",
        papeis: ["planner_dentist"],
        manual: "6.3",
      },
      {
        tipo: "melhoria",
        texto:
          "O plano só vai para o Coordenador com a prioridade de todos os procedimentos de todas as opções. A tela diz quantos faltam, e o botão Definir agora abre a lista.",
        papeis: ["planner_dentist"],
        manual: "6.3",
      },
    ],
  },
  {
    versao: "0.371.1",
    data: "2026-10-30",
    migracao: null,
    titulo: "A janela de agendamento não corta mais a tela",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Nomes longos de procedimento alargavam a janela de agendamento, e ela passava a rolar de lado, cortando o que estava à esquerda. Agora o nome quebra a linha, no computador e no celular.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.371.0",
    data: "2026-10-30",
    migracao: "0338",
    titulo: "Quem aprova e quem vende enxergam o tratamento como ele foi montado",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A negociação agora mostra quantos atendimentos e sessões o tratamento tem e o tempo de cadeira. Os números mudam na hora quando um procedimento é desmarcado, e a lista de atendimentos abre logo abaixo.",
        papeis: ["commercial_consultant"],
        manual: "6.5",
      },
      {
        tipo: "melhoria",
        texto:
          "Ao aprovar um plano, cada opção já mostra a sequência de atendimentos aberta, junto do odontograma daquela opção.",
        papeis: ["clinical_coordinator"],
        manual: "6.2",
      },
      {
        tipo: "correcao",
        texto:
          "O tempo do tratamento passou a ser o da sequência montada pelo Planner, em todas as telas, inclusive na apresentação ao cliente. Antes, sessões juntas e tempos ajustados não entravam na conta. Enquanto a sequência não está pronta, o número aparece como estimativa.",
        papeis: ["planner_dentist", "clinical_coordinator", "commercial_consultant", "unit_manager"],
        manual: "6.3",
      },
      {
        tipo: "correcao",
        texto:
          "O Consultor da Franqueadora não conseguia ver a sequência do Planner, e a aba Plano da ficha não aparecia para ele. Agora as duas funcionam.",
        papeis: ["commercial_consultant"],
        manual: "6.5",
      },
      {
        tipo: "correcao",
        texto:
          "Em Planos do cliente, plano sem opção principal mostrava 0 procedimentos, e plano substituído aparecia como Em revisão. Agora mostram a quantidade certa e a situação Substituído.",
        papeis: ["commercial_consultant"],
        manual: "6.5",
      },
    ],
  },
  {
    versao: "0.370.0",
    data: "2026-10-30",
    migracao: "0337",
    titulo: "Atendimentos e sequência: mais rápido, com mais informação e parte do plano",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A janela Atendimentos e sequência podia abrir num plano antigo, já substituído, e parecer que a configuração tinha sumido. Agora ela sempre mostra o plano selecionado na tela, e a nova versão do plano leva a configuração junto.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "correcao",
        texto:
          "As sessões só aparecem em Sessões & Procedimentos depois da venda. Antes, um plano apenas aprovado pelo Coordenador já aparecia como se tivesse sido vendido. Na venda, as sessões já nascem na sequência que o Planner montou.",
        papeis: "todos",
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "melhoria",
        texto:
          "Organizar os atendimentos ficou mais rápido: a lista muda na hora e salva sozinha. Cada linha mostra dente, faces, região e prioridade. Dá para digitar a posição, marcar sessões e juntar no mesmo atendimento, e ordenar por prioridade.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "O plano só vai para o Coordenador com a sequência confirmada em todas as opções. O botão mostra se está Configurado ou Pendente. Se entrar ou sair um procedimento, volta a ficar pendente.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "O Coordenador Clínico e o Consultor Comercial passam a ver os atendimentos e a sequência sugeridos pelo Planner. Só leitura: para pedir mudança, o Coordenador devolve o plano com a observação.",
        papeis: ["clinical_coordinator", "commercial_consultant"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.369.0",
    data: "2026-10-28",
    migracao: null,
    titulo: "Prontuário reorganizado: atenção num painel só, programas lado a lado, abas em grupos e a aba certa para cada função",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O topo do prontuário ficou enxuto: abaixo do cabeçalho vem um painel \"Precisa de atenção\" com uma linha por aviso (decisão obrigatória, alertas da anamnese, anamnese a preencher, controle de qualidade, cobranças em atraso, cadastro incompleto) e o botão da ação ao lado; depois, PPR+, Ortodontia e Empresarial lado a lado, em cartões pequenos, com a situação dita uma vez. Antes eram nove blocos empilhados, e o PPR+ repetia a situação em três lugares.",
        papeis: "todos",
        manual: "2.9. O prontuário: o que você vê primeiro",
      },
      {
        tipo: "melhoria",
        texto:
          "As abas do prontuário ganharam grupos (Pessoa, Clínico, Tratamento, Dinheiro) e a ficha abre na aba do seu trabalho: o Dentista no Desenvolvimento Clínico, o Coordenador no Clínico, o Planner no Plano, os demais no Cadastro. O \"Abrir\" dos avisos continua levando à aba do assunto.",
        papeis: "todos",
        manual: "2.9. O prontuário: o que você vê primeiro",
      },
      {
        tipo: "melhoria",
        texto:
          "Na aba Desenvolvimento Clínico, o campo da evolução e os procedimentos de hoje vêm primeiro; o odontograma do atendimento e o resumo do plano aprovado ficam recolhidos, abrindo com um clique.",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "2.9. O prontuário: o que você vê primeiro",
      },
      {
        tipo: "correcao",
        texto:
          "No modo escuro, os selos de situação do PPR+ e da Ortodontia (aguardando, ativo, suspenso, contenção) sumiam sobre o fundo. Ganharam a versão escura.",
        papeis: "todos",
        manual: "2.9. O prontuário: o que você vê primeiro",
      },
    ],
  },
  {
    versao: "0.368.0",
    data: "2026-10-28",
    migracao: "0336",
    titulo: "Ortodontia: os avisos da rotina diária — manutenção vencida, falta, reavaliação vencida e mensalidade atrasada",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A rotina diária da ortodontia passou a avisar no sino, uma vez por fato: manutenção vencida sem agendamento (prevista há mais de 7 dias, nada marcado — uma por vez) e falta na última manutenção sem nada marcado depois vão para a Recepção e o Gerente; reavaliação (ou controle da contenção) vencida vai para o Coordenador e o ortodontista do caso; mensalidade atrasada vai para o Gerente e o Financeiro. O aviso abre a ficha do caso.",
        papeis: ["receptionist", "unit_manager", "clinical_coordinator", "dentist", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "A mensalidade que venceu e não foi paga passa a ficar \"Atrasada\" sozinha, todo dia, pela rotina. O botão \"Marcar atrasadas\" continua para quem não quer esperar.",
        papeis: ["unit_manager", "finance_franchisor", "receptionist"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.367.0",
    data: "2026-10-28",
    migracao: "0335",
    titulo: "Ortodontia: mensalidades por lote — avisos a 60/30/15 dias, renovar ou encerrar, pontualidade na baixa, reajuste e suspensão",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "As mensalidades da ortodontia passam a ser emitidas por lote: ao iniciar o tratamento, as N mensalidades do acordo nascem de uma vez (uma por mês, cada uma na sua competência da DRE). A ficha do caso mostra o lote que vale (quantas, de que mês a que mês, quando vence a última). Casos antigos sem lote continuam com o botão \"Gerar mensalidades do mês\" ou ganham um lote pela ficha.",
        papeis: ["unit_manager", "clinical_coordinator", "finance_franchisor", "receptionist"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "Faltando 60 dias para a última mensalidade do lote, e de novo a 30 e a 15 dias, e quando ela vence sem decisão, o Gerente e o Financeiro recebem o aviso \"Ortodontia: lote de mensalidades termina em…\" (um por marco). Na ficha do caso: \"Emitir novas mensalidades\" (lote novo, com o valor sugerido já com o reajuste anual depois de 12 meses) ou \"Não será necessário\" (finalizando).",
        papeis: ["unit_manager", "finance_franchisor", "clinical_coordinator"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "Dar baixa pede a data do pagamento. Pago até o vencimento, o desconto de pontualidade do acordo entra sozinho e a tela mostra o valor líquido antes de confirmar; a DRE e o caixa passam a valer o líquido. Desfeita a baixa, o valor cheio volta.",
        papeis: ["unit_manager", "finance_franchisor", "receptionist", "clinical_coordinator"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "Situação nova: \"Suspenso\". Quando o lote termina e o paciente não assume as próximas mensalidades (ou por outro motivo da unidade), o Gerente ou o Coordenador suspende o tratamento com motivo: as manutenções previstas param e as mensalidades seguintes saem. Nunca é automático. Dá para retomar (e emitir um lote novo) ou interromper. A tela Atenção avisa \"lote terminando\", \"sem mensalidades assumidas\" e \"suspenso\".",
        papeis: ["unit_manager", "clinical_coordinator", "receptionist", "dentist"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "O termo do tratamento passou a dizer quantas mensalidades são emitidas por lote e por qual forma, que novas serão emitidas se o tratamento continuar, o desconto de pontualidade, o reajuste anual (percentual da Configuração da Ortodontia) e que, sem assumir as novas mensalidades, o tratamento é suspenso e pode ser cancelado.",
        papeis: ["unit_manager", "clinical_coordinator", "commercial_consultant", "receptionist"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.366.0",
    data: "2026-10-28",
    migracao: "0334",
    titulo: "Ortodontia: do Comercial ao caso — o acordo na negociação e o caso que nasce no fechamento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na negociação, quando a opção é de ortodontia, o Consultor fecha o \"Acordo ortodôntico\": mensalidade, quantas mensalidades neste lote, como são emitidas (PIX, débito ou crédito recorrente, cartão parcelado, boleto ou à vista do período), dia de vencimento, desconto por pontualidade e se a contenção é cobrada. Fora dos limites da unidade (mensalidade mínima, pontualidade máxima), a negociação cai em autorização do Gerente, como qualquer outra regra.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "Contrato assinado e pagamento confirmado numa venda com ortodontia: o caso ortodôntico nasce sozinho, em \"Aguardando início\", com as características do Planner e o acordo do Consultor. O Gerente, o Coordenador e a Recepção recebem o aviso \"Ortodontia: caso fechado — agendar a instalação\". O botão \"Novo caso\" deixou de existir.",
        papeis: ["unit_manager", "clinical_coordinator", "receptionist", "commercial_consultant", "commercial_assistant"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "Paciente que já estava em tratamento antes do sistema entra como \"Caso legado\" (link no Painel da Ortodontia, para o Gerente e o Coordenador), com o motivo registrado. O Admin abre ou fecha essa porta por unidade na Configuração da Ortodontia.",
        papeis: ["unit_manager", "clinical_coordinator"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "O Painel da Ortodontia ganhou o número \"Aguardando início\": quem fechou e ainda não instalou, com a data da instalação marcada ou \"sem horário\". A tela Atenção e o Início (cartão \"Ortodontia: aguardando instalação sem horário\") mostram o mesmo. Os avisos da Ortodontia ganharam categoria própria no sino.",
        papeis: ["unit_manager", "clinical_coordinator", "receptionist", "franchisee"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "A Configuração da Ortodontia ganhou o desconto por pontualidade sugerido, a pontualidade máxima e a mensalidade mínima (rede e unidade). O orçamento impresso passa a mostrar o acordo fechado na negociação.",
        papeis: ["unit_manager", "franchisor_staff", "commercial_consultant"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.365.0",
    data: "2026-10-28",
    migracao: "0333",
    titulo: "Ortodontia: do clínico ao plano — indicação na avaliação, proposta no plano e o termo com quem inicia",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na avaliação e na reavaliação, o Coordenador Clínico pode marcar \"Indicar tratamento ortodôntico\" (com uma observação) no passo do exame clínico. É uma sugestão: o Dentista Planner vê a indicação no cockpit dele, num cartão próprio, e decide no plano.",
        papeis: ["clinical_coordinator", "planner_dentist"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "A opção do plano que tem procedimento de Ortodontia ganhou o bloco \"Proposta ortodôntica\": o Planner define o tipo de aparelho, os meses previstos (uma referência), o intervalo das manutenções e a contenção final. O Coordenador aprova junto com a opção, como sempre; depois de enviado, o bloco tranca com o plano. O Consultor vê a proposta no orçamento impresso, e o caso aberto a partir da venda já nasce com essas características.",
        papeis: ["planner_dentist", "clinical_coordinator", "commercial_consultant", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "O termo do tratamento ortodôntico passou a dizer que o prazo previsto é uma referência, não um compromisso de data; quem é o ortodontista que inicia o tratamento (ou que será designado pela clínica) e que outro ortodontista da equipe pode continuar; e qual a contenção prevista pelo Planner.",
        papeis: ["unit_manager", "clinical_coordinator", "commercial_consultant", "receptionist"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "Caso sem ortodontista escolhido: quando a Recepção agenda a instalação (início de tratamento ou sessão) com um dentista da unidade, ele passa a ser o ortodontista responsável, e isso fica no histórico do caso. Trocar o responsável na ficha também fica registrado (de quem para quem).",
        papeis: ["receptionist", "unit_manager", "clinical_coordinator", "dentist"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.364.0",
    data: "2026-10-28",
    migracao: "0332",
    titulo: "Ortodontia: a tela do ortodontista — sem valores, com os alertas e o prontuário a um clique",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "O dentista ortodontista não vê mais nenhum valor da ortodontia: nem a mensalidade, nem as cobranças, nem o que o paciente pagou. Isso vale na ficha do caso, na lista de casos e no cartão do prontuário — e o próprio banco deixou de entregar esses números a ele. Quem gere, a Recepção, o Franqueado e o Financeiro continuam vendo.",
        papeis: ["dentist", "unit_manager", "clinical_coordinator", "receptionist", "franchisee"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "O Coordenador Clínico passou a ver os valores da ortodontia (mensalidade, cobranças e situação financeira do paciente). A baixa continua sendo do Gerente e do Financeiro.",
        papeis: ["clinical_coordinator", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "A evolução que o ortodontista registra na manutenção (fio/arco, observações, próximo passo) vai também para o Desenvolvimento Clínico do prontuário, como uma anotação dele. Se a anotação daquele atendimento já estiver trancada (atendimento concluído), a evolução entra como adendo — nada se apaga.",
        papeis: ["dentist", "clinical_coordinator", "planner_dentist", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "A ficha do caso ortodôntico mostra, logo no alto, os alertas da anamnese do paciente (alergia, gestante, medicamentos…) e ganhou dois botões: \"Planos de tratamento\" e \"Desenvolvimento clínico\", que abrem a aba certa do prontuário para o ortodontista ver o que os outros profissionais estão propondo e fazendo.",
        papeis: ["dentist", "clinical_coordinator", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "correcao",
        texto:
          "Concluir uma manutenção de um caso que ainda não tinha procedimento de manutenção configurado dava erro (e travava a conclusão do atendimento na agenda). Agora a manutenção é concluída e o repasse nasce com valor zero, para alguém perceber e configurar o procedimento.",
        papeis: ["dentist", "clinical_coordinator", "receptionist", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.363.0",
    data: "2026-10-28",
    migracao: "0331",
    titulo: "Ortodontia: contenção, quem dá baixa e o prazo que conta as faltas",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A mensalidade da ortodontia é cobrada até a entrega das contenções. Na ficha do caso, o botão \"Entregar contenções\" finaliza o tratamento na hora: a mensalidade dos meses seguintes é cancelada e o paciente passa a \"Em acompanhamento\" (controle daqui a um intervalo de reavaliação). \"Dar alta\" encerra o acompanhamento.",
        papeis: ["unit_manager", "clinical_coordinator", "receptionist", "dentist"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "A contenção pode ser cobrada: na Configuração da Ortodontia (rede e unidade) você liga a cobrança, informa o valor e uma condição especial (ex.: em até 3x sem juros). Cada caso nasce com a cópia e pode ajustar. Ao entregar, a cobrança da contenção aparece em Mensalidades e entra na DRE na mesma linha da ortodontia (\"Ortodontia — mensalidades e contenções\"). O termo do paciente diz se a contenção é cobrada ou incluída.",
        papeis: ["unit_manager", "clinical_coordinator", "franchisee", "franchisor_staff", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "aviso",
        texto:
          "Quem dá baixa na mensalidade da ortodontia passou a ser o Gerente da unidade e o Financeiro (da Franqueadora), além do Admin. A Recepção continua vendo a situação de cada paciente (na ficha do caso, em Atenção e na tela Mensalidades, sem botões) para ajudar o Gerente e o Financeiro.",
        papeis: ["unit_manager", "receptionist", "franchisee", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "Cada falta a uma manutenção prorroga o término previsto em um intervalo de manutenção (30 dias por padrão) e o cronograma ganha a vaga correspondente no fim. A ficha do caso, a lista de casos e o Painel mostram a assiduidade do paciente (realizadas ÷ realizadas + faltas) e quantos dias as faltas prorrogaram. A falta fica registrada: para reagendar, basta agendar — o novo horário liga-se à próxima prevista.",
        papeis: ["unit_manager", "clinical_coordinator", "receptionist", "dentist", "franchisee", "franchisor_staff"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "melhoria",
        texto:
          "O termo do tratamento ortodôntico e as condições no orçamento impresso passaram a dizer: a mensalidade vai até a entrega das contenções, que finaliza o tratamento e abre o acompanhamento; se a contenção é cobrada (valor e condição) ou incluída; e que cada falta prorroga o término previsto.",
        papeis: ["unit_manager", "clinical_coordinator", "commercial_consultant", "receptionist"],
        manual: "2.8. Ortodontia",
      },
    ],
  },
  {
    versao: "0.362.0",
    data: "2026-10-27",
    migracao: "0330",
    titulo: "A hora clínica calculada sozinha, e comparada entre as unidades",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na Precificação, a hora de cadeira deixou de ser digitada: o sistema calcula a hora clínica da unidade pelos últimos 3 meses fechados — o custo fixo do Financeiro (pessoal, aluguel, contas, administrativo, marketing e a depreciação dos bens) dividido pelas horas de cadeira da agenda vezes a ocupação esperada (80%, ajustável). A tela mostra a conta passo a passo e, ao lado, quanto a hora custou de verdade pelos atendimentos concluídos.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "Admin Master",
      },
      {
        tipo: "aviso",
        texto:
          "Enquanto a unidade não tiver custo fixo lançado no Financeiro ou horas de cadeira na agenda, vale o valor digitado — agora chamado \"Valor provisório\" — e a tela diz o que falta. A negociação e a venda direta passam a usar a mesma hora da Precificação.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "Admin Master",
      },
      {
        tipo: "novidade",
        texto:
          "No Financeiro, o Painel da rede ganhou a aba Hora clínica: a hora de cada unidade lado a lado, com custo fixo por mês, horas de cadeira, ocupação esperada e real, a hora real e quanto cada uma está acima ou abaixo da hora da rede. Abrir na unidade leva ao Ponto de equilíbrio dela.",
        papeis: ["finance_franchisor"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.361.0",
    data: "2026-10-27",
    migracao: "0329",
    titulo: "Ortodontia: o módulo para acompanhar quem está em tratamento ortodôntico",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Novo item Ortodontia no menu. Cada paciente em tratamento ortodôntico vira um caso, com ortodontista, tipo de aparelho, cronograma de manutenções, mensalidade e situação (aguardando início, em tratamento, contenção, finalizado, interrompido). A ficha do caso mostra o cronograma, a evolução de cada manutenção, as mensalidades, as indicações do paciente e o histórico.",
        papeis: [
          "unit_manager", "clinical_coordinator", "receptionist", "franchisee",
          "franchisor_staff", "finance_franchisor", "dentist",
        ],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "A tela Atenção da Ortodontia lista quem precisa de ação: sem próximo agendamento, manutenção vencida, faltou na última, reavaliação vencida, pedido clínico aberto, término atrasado e mensalidade atrasada — é a tela da Recepção.",
        papeis: ["receptionist", "unit_manager", "clinical_coordinator"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "A agenda liga sozinha: um agendamento do paciente com o ortodontista do caso vira a manutenção do cronograma; concluir o atendimento marca a manutenção como realizada e gera o repasse do ortodontista (que recebe por manutenção realizada); falta marca como faltou.",
        papeis: ["receptionist", "dentist", "clinical_coordinator", "unit_manager"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "A mensalidade da ortodontia é uma cobrança própria (não é procedimento): a tela Mensalidades gera o mês, dá baixa e marca as atrasadas. Cada mensalidade entra na DRE da unidade na linha nova \"Ortodontia — mensalidades\" (1.1.04), e a baixa entra no fluxo de caixa.",
        papeis: ["unit_manager", "receptionist", "franchisee", "franchisor_staff", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "O Painel da Ortodontia mostra, por unidade e para a rede: em tratamento, novos, finalizados, no prazo × atrasados, faltas, sem agendamento, previsão de término (3, 6 e 12 meses), receita das mensalidades, inadimplência, de onde vêm os pacientes (Indica +Risos, Riso+, Empresarial, indicação) e a evolução mês a mês.",
        papeis: ["unit_manager", "clinical_coordinator", "franchisee", "franchisor_staff", "finance_franchisor"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "novidade",
        texto:
          "O orçamento impresso (proposta) ganha o bloco \"Condições do tratamento ortodôntico\" quando o plano tem procedimento de Ortodontia, e a ficha do caso imprime o Termo do tratamento ortodôntico — os dois dizem que a mensalidade é devida mesmo sem comparecer à manutenção.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager", "clinical_coordinator"],
        manual: "2.8. Ortodontia",
      },
      {
        tipo: "aviso",
        texto:
          "Permissões novas em Administração → Permissões: Ortodontia (o módulo), Painel da Ortodontia, Gerir o caso ortodôntico, Registrar manutenção ortodôntica e Mensalidades da ortodontia. A Recepção nasce com o módulo e as mensalidades, sem o Painel.",
        papeis: "todos",
        manual: "13b. Para o Admin Master: alterar permissões",
      },
    ],
  },
  {
    versao: "0.360.0",
    data: "2026-10-27",
    migracao: "0328",
    titulo: "Grupos de procedimentos: escolher de onde sai o desconto do pacote",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No preço do pacote, o Admin Master escolhe de onde sai o desconto (ou o acréscimo): um pouco de cada (o mesmo % em todos, como era), de um procedimento só (digita o total do pacote e o desconto inteiro sai daquele procedimento) ou o preço de cada um. O cartão do grupo mostra de onde sai, e o plano já lança cada procedimento com o seu preço no pacote.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.359.0",
    data: "2026-10-27",
    migracao: null,
    titulo: "A margem da venda conta cadeira, imposto e material",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O quadro Margem da venda, na negociação e na venda direta, passou a fazer a mesma conta da Precificação: além do repasse, a hora de cadeira, o material e o laboratório dos kits e o imposto + taxa média sobre o preço. Na compra parcial, só os itens aceitos entram. Assim a margem mínima vale a mesma coisa nas duas telas.",
        papeis: ["commercial_consultant", "unit_manager", "receptionist"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.358.0",
    data: "2026-10-27",
    migracao: null,
    titulo: "Precificação: margem mínima para o preço mínimo",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Ao lado da margem desejada, a Precificação ganhou a margem mínima: o preço normal se mede pela desejada e o preço mínimo pela mínima (a tabela mostra a linha Meta com as duas, e o filtro usa as duas). A margem mínima é a mesma do alerta de margem da negociação e da venda direta — salvá-la liga aquele aviso para o Comercial.",
        papeis: ["commercial_consultant"],
        manual: "Admin Master",
      },
    ],
  },
  {
    versao: "0.357.0",
    data: "2026-10-27",
    migracao: null,
    titulo: "Precificação: a conta no preço mínimo e o filtro pela margem",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Na Precificação, o procedimento com preço mínimo mostra a margem nos dois preços: na linha, numa tabela preço normal × preço mínimo (custo, imposto + taxa e margem) e na comparação por nível. E o filtro Mostrar separa os que estão na margem desejada ou acima, os abaixo dela, os abaixo no preço mínimo e os sem preço — com a quantidade de cada um.",
        papeis: [],
        manual: "Admin Master",
      },
    ],
  },
  {
    versao: "0.356.0",
    data: "2026-10-27",
    migracao: "0327",
    titulo: "O preço mínimo do procedimento trava a negociação",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Se o desconto da negociação deixar um procedimento abaixo do preço mínimo do cadastro, a negociação fica aguardando a autorização do Gerente, como o desconto acima do teto — e o painel avisa antes de salvar. Se a unidade tiver preço próprio menor, vale o dela; e o procedimento lançado por um grupo com preço de pacote ou mínimo próprio segue a regra do grupo.",
        papeis: ["commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.355.0",
    data: "2026-10-27",
    migracao: null,
    titulo: "Procedimentos e grupos: o repasse em % do preço e do preço mínimo",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O repasse ao dentista passou a mostrar dois percentuais: sobre o preço normal e sobre o preço mínimo (ex.: R$ 7,50 = 5% do preço · 6,82% no mínimo). Vale no cartão do procedimento, no repasse por nível, no formulário e, nos grupos, na tabela de repasse do pacote, que ganhou a coluna Mínimo.",
        papeis: ["planner_dentist", "unit_manager"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.354.0",
    data: "2026-10-27",
    migracao: "0326",
    titulo: "Grupos de procedimentos: preço mínimo, repasse do pacote e vínculo rápido",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O Admin Master define o preço mínimo de cada grupo (em % da tabela ou o total). Se o desconto da negociação deixar o pacote abaixo do mínimo, a negociação fica aguardando a autorização do Gerente, como o desconto acima do teto — e o painel avisa antes de salvar.",
        papeis: ["commercial_consultant", "unit_manager", "planner_dentist"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "No cartão do grupo, o repasse ao dentista de cada procedimento por nível, em R$ e em % do preço no pacote, com o total. No cartão do procedimento, a linha Grupos mostra em quais grupos ele está, e o botão Vincular a grupo põe ou tira o procedimento de um grupo sem abrir o grupo.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.353.0",
    data: "2026-10-27",
    migracao: "0325",
    titulo: "Grupos de procedimentos: preço de pacote (desconto ou acréscimo)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Em Procedimentos → Grupos, o Admin Master define o preço do pacote de cada grupo: desconto ou acréscimo, digitando o percentual ou o total (um mostra o outro). No plano, os procedimentos lançados pelo botão Grupo já entram com o preço do pacote, e o orçamento impresso e a apresentação mostram a linha \"Pacote …: de R$ … por R$ …\". O Planner vê o preço do pacote, mas não muda.",
        papeis: ["planner_dentist", "commercial_consultant"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.352.0",
    data: "2026-10-27",
    migracao: null,
    titulo: "Procedimentos: repasse ao dentista em R$ ou em %",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No cadastro do procedimento e no repasse por nível, o repasse ao dentista pode ser digitado em R$ ou em percentual do preço padrão: digitou um, o outro aparece ao lado. O que fica gravado é o valor em R$ — se o preço mudar depois, o repasse continua o mesmo e o percentual muda. A lista mostra o repasse com o percentual (ex.: R$ 150,00 (30% do preço)) e deixou de mostrar \"% + R$\", que não era o que o repasse pagava.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.351.0",
    data: "2026-10-27",
    migracao: null,
    titulo: "Agenda e Atendimento: a apresentação comercial tem marca própria",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A apresentação comercial continua na mesma agenda e no mesmo Atendimento da unidade (regra da rede: a recepção acompanha de perto), mas agora se distingue de relance: contorno rosa, o ícone de apresentação e o tipo escrito na mesma cor e, no Atendimento, o selo Comercial ao lado do nome. A cor de fundo continua dizendo a situação (agendado, confirmado).",
        papeis: ["receptionist", "unit_manager", "commercial_consultant"],
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.350.0",
    data: "2026-10-27",
    migracao: "0324",
    titulo: "Grupos de procedimentos: lançar vários procedimentos de uma vez no plano",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Em Procedimentos → Grupos, o Planner e o Admin montam grupos de procedimentos que andam juntos — implante + prótese sobre implante, canal + restauração —, na ordem em que entram no plano. Os grupos valem para a rede inteira.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "No plano, o botão Grupo lança o grupo inteiro: você toca nos dentes uma vez e cada dente recebe todos os procedimentos. Cada um entra como item normal, com o preço do catálogo e uma etiqueta com o nome do grupo; o orçamento e a apresentação continuam item a item.",
        papeis: ["planner_dentist", "clinical_coordinator"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.349.0",
    data: "2026-10-26",
    migracao: null,
    titulo: "Medalhas de certificação: na lista e na ficha de Risartanos e no seu Início",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na lista de Risartanos, cada pessoa mostra uma medalha por função em que cumpriu a missão de certificação. Dourada é a função de hoje; mais clara, uma função que ela já teve. O filtro Certificado em… acha quem pode cobrir um colega.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "novidade",
        texto:
          "A ficha do Risartano ganhou a seção Certificações, com o histórico de cada medalha: a data, se foi a certificação ou uma reciclagem, e se foi automática ou aprovada pelo Admin.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "novidade",
        texto:
          "Quem já foi certificado vê as próprias medalhas no Início, no quadro Sua certificação.",
        papeis: "todos",
        manual: "Quando você cumpre a missão",
      },
    ],
  },
  {
    versao: "0.348.1",
    data: "2026-10-26",
    migracao: null,
    titulo: "Certificação: as fichas de anamnese do Coordenador e os lançamentos da Conciliação passam a contar",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O item \"Anamneses clínicas preenchidas\" da missão do Coordenador contava uma tela antiga e ficava sempre em zero. Agora conta as fichas de anamnese preenchidas na ficha do cliente, desde o aceite da missão — não é preciso refazer nada.",
        papeis: ["clinical_coordinator"],
        manual: "O portão: por que o sistema real começa fechado",
      },
      {
        tipo: "correcao",
        texto:
          "O item \"Lançamentos no razão\" do Financeiro da Franqueadora passa a contar os lançamentos feitos em Financeiro → Conciliação (Lançar ou Transferência).",
        papeis: ["finance_franchisor"],
        manual: "O portão: por que o sistema real começa fechado",
      },
      {
        tipo: "aviso",
        texto:
          "O item de anamnese saiu da lista do Dentista: só o Coordenador consegue preencher a ficha, e o item nunca teria como ser cumprido.",
        papeis: ["dentist"],
        manual: "O portão: por que o sistema real começa fechado",
      },
    ],
  },
  {
    versao: "0.348.0",
    data: "2026-10-26",
    migracao: "0323",
    titulo: "Compras: quem pediu cada lista, em que pé ela está, e avisos no sino para comprar e para aprovar",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Em Compras → Pedir, cada lista mostra quem pediu (com a função), a unidade, o dia e a hora — e, depois do envio, quem enviou e quando. Na Mesa de negociação, cada lista esperando mostra quem a enviou.",
        papeis: ["unit_manager", "clinical_coordinator", "asb", "franchisee", "purchaser", "finance_franchisor"],
        manual: "Fluxo 5 — Compras: pedir, negociar, aprovar e receber",
      },
      {
        tipo: "melhoria",
        texto:
          "Cada lista diz em que pé está e de quem é a vez. \"Enviada\" quer dizer que ela está com a Franqueadora, esperando a negociação — ainda não há nada para aprovar. Quando a negociação fecha, a lista mostra o link Ir para Aprovar.",
        papeis: ["unit_manager", "clinical_coordinator", "asb", "franchisee"],
        manual: "Fluxo 5 — Compras: pedir, negociar, aprovar e receber",
      },
      {
        tipo: "novidade",
        texto:
          "Quando há itens esperando a aprovação da unidade, toda tela de Compras mostra uma faixa dourada no alto com o botão Aprovar agora.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "Fluxo 5 — Compras: pedir, negociar, aprovar e receber",
      },
      {
        tipo: "novidade",
        texto:
          "Avisos de Compras no sino: a lista enviada avisa o Comprador, o Financeiro da Franqueadora e o Admin; a negociação fechada avisa quem aprova em cada unidade. Os dois ficam na aba nova Compras da central de notificações.",
        papeis: ["unit_manager", "purchaser", "finance_franchisor"],
        manual: "Fluxo 5 — Compras: pedir, negociar, aprovar e receber",
      },
    ],
  },
  {
    versao: "0.347.0",
    data: "2026-10-25",
    migracao: "0322",
    titulo: "Metas: relatório de resultados, duplicar meta, modelos editáveis e aba Metas no sino",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Metas → Resultados: as metas encerradas no período, com a taxa de atingimento por unidade, por indicador e por objetivo, quem mais atinge as metas individuais e a planilha em Excel. Só percentuais.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Duplicar meta: na ficha, um clique cria um rascunho igual com o período seguinte já preenchido e o alvo copiado, com a sugestão pelo histórico ao lado.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Os modelos de meta passam a ser editáveis em Metas → Modelos (Admin e Franqueadora): criar, editar e desativar. Mudar um modelo não muda as metas que já nasceram dele.",
        papeis: ["franchisor_staff"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto: "Os avisos de meta ganharam a aba própria Metas na central de notificações (antes caíam em Outras).",
        papeis: "todos",
        manual: "2.7. Metas (SMART)",
      },
    ],
  },
  {
    versao: "0.346.0",
    data: "2026-10-24",
    migracao: "0321",
    titulo: "Metas: avisos no sino, modelos prontos, campeonato entre unidades e reconhecimento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "As metas avisam no sino: nova meta, começou, faltam 3 dias, marco atingido, meta e Super Meta atingidas e o resultado no fim. O \"atrás do ritmo\" vai só para quem criou e para os gestores. Nenhum aviso mostra valor em R$.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Nova meta pode começar de um modelo pronto (Mês do Riso+, Avaliações do mês, Reduzir faltas, Ortodontia no trimestre e outros), e o passo M sugere o alvo pelo histórico (+10%).",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Campeonato entre unidades: a ficha da meta de várias unidades mostra o pódio e a posição de cada uma pelo percentual do próprio alvo; no Início aparece \"Sua unidade: 3º de 12\" e, na meta individual, \"Você: 2º de 8\". Dá para desligar o ranking na meta.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "A meta pode descrever o reconhecimento combinado (meta e Super Meta). Ele aparece na ficha e no cartão; meta atingida ganha o selo de troféu no Início por 7 dias. Nada vai ao Financeiro.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
    ],
  },
  {
    versao: "0.345.0",
    data: "2026-10-24",
    migracao: "0320",
    titulo: "Metas: margens, ponto de equilíbrio, ocupação da cadeira e mais 9 indicadores",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "13 indicadores novos nas Metas: desconto médio, vendas canceladas, margem líquida e de contribuição, ponto de equilíbrio, recebimento em dia, ocupação e horas ociosas da cadeira, tratamentos concluídos, conversão da Jornada, clientes reativados, certificações e relatos.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "A meta de ocupação da cadeira usa a mesma conta do Planejamento Anual: o número da meta é o mesmo da tela da agenda no mesmo período.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Na meta de ponto de equilíbrio, a ficha mostra quanto falta para empatar em R$ e em atendimentos.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "correcao",
        texto:
          "A meta de receita faturada (DRE) passa a ser medida também pela rotina da madrugada — antes, o resultado final congelaria em zero.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
    ],
  },
  {
    versao: "0.344.0",
    data: "2026-10-23",
    migracao: "0319",
    titulo: "Metas: receita, inadimplência, produção, Riso+, Indica +Risos e Empresarial",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "16 indicadores novos nas Metas: receita recebida e faturada, inadimplência (taxa e valor), recuperação, conversão, produção do dentista, opções de plano aprovadas, novos clientes que avaliaram, cancelamentos e vidas do Riso+, indicações e Embaixadores do Indica +Risos, empresas e vidas do Empresarial. E vendas por especialidade (ex.: Ortodontia).",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Metas de \"no máximo\" (como cancelamentos do Riso+): a barra mostra quanto do limite já foi usado — verde enquanto acompanha o prazo, vermelha se estourar.",
        papeis: "todos",
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Inadimplência e vidas são fotografias: valem o número de cada dia. O sistema guarda uma foto por dia e o resultado da meta é o valor do último dia do prazo.",
        papeis: "todos",
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "aviso",
        texto:
          "Nas metas financeiras (inclusive a taxa de inadimplência), quem não vê o financeiro da unidade vê só o percentual da meta, com o aviso \"Números do financeiro só para a gestão\".",
        papeis: "todos",
        manual: "2.7. Metas (SMART)",
      },
    ],
  },
  {
    versao: "0.343.0",
    data: "2026-10-23",
    migracao: "0318",
    titulo: "Metas: metas SMART da rede e da unidade, com a barra do realizado",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Menu novo, Metas: as metas da rede e da unidade em cinco abas (Ativas, A iniciar, Pausadas, Finalizadas e Canceladas), cada uma com a barra do quanto já foi feito, a cor do ritmo e a previsão de como termina. O número vem direto do sistema — ninguém digita.",
        papeis: "todos",
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "novidade",
        texto:
          "Quem participa de uma meta vê no Início o cartão \"Minhas metas\", com a barra da equipe e, na meta individual, a sua.",
        papeis: "todos",
        manual: "2.2. A tela de Início",
      },
      {
        tipo: "novidade",
        texto:
          "A Franqueadora cria metas da rede ou de várias unidades; o Gerente e o Franqueado, da própria unidade. A criação segue os cinco passos do SMART, com o histórico da unidade para conferir se o alvo é realista e a meta escrita por extenso.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
      {
        tipo: "aviso",
        texto:
          "Depois de publicada, toda alteração na meta pede o motivo e fica no histórico. Pausar e cancelar também pedem o motivo. Ao terminar o prazo, o resultado é congelado.",
        papeis: ["franchisor_staff", "unit_manager", "franchisee"],
        manual: "2.7. Metas (SMART)",
      },
    ],
  },
  {
    versao: "0.342.0",
    data: "2026-10-22",
    migracao: "0317",
    titulo: "Em qual conta o dinheiro entrou: cada conta da Conciliação soma só o que é dela",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Ao receber e ao pagar aparece o campo \"Entrou em\" / \"Saiu de\", já preenchido: dinheiro vem com o Caixa, cartão, Pix e boleto vêm com a conta principal da unidade. Dá para trocar antes de confirmar.",
        papeis: ["receptionist", "unit_manager", "finance_franchisor"],
        manual: "Em qual conta o dinheiro está",
      },
      {
        tipo: "correcao",
        texto:
          "Na Conciliação, cada conta bancária passa a somar só o dinheiro dela. Antes, com duas contas na unidade, o \"Saldo pelo sistema\" de cada uma somava o das duas, e o dinheiro recebido em espécie aparecia como diferença contra o banco.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "Em qual conta o dinheiro está",
      },
      {
        tipo: "novidade",
        texto:
          "O Caixa (dinheiro em espécie) vira uma conta da unidade, criada sozinha na primeira baixa em dinheiro, com o saldo que deve estar na gaveta. O depósito no banco se lança pela linha do extrato: Transferência → É com o Caixa.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "Em qual conta o dinheiro está",
      },
      {
        tipo: "aviso",
        texto:
          "Marque a conta principal da unidade em Conciliação → Editar conta. Com uma conta só, ela já é a principal.",
        papeis: ["unit_manager", "finance_franchisor"],
        manual: "Em qual conta o dinheiro está",
      },
    ],
  },
  {
    versao: "0.341.2",
    data: "2026-10-22",
    migracao: "0316",
    titulo: "O motivo da devolução ao Coordenador e o aviso de adesão ao PPR+ passam a chegar",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quando o Planner devolve um caso ao Coordenador, o Coordenador passa a receber no sino o aviso \"Caso devolvido pelo Centro de Planejamento\" com o motivo escrito. Antes a fase mudava, mas o recado com o motivo não era entregue.",
        papeis: ["planner_dentist", "clinical_coordinator"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "correcao",
        texto:
          "Ao registrar uma adesão ao PPR+, a recepção, o gerente e o coordenador da unidade passam a receber o aviso no sino. Antes esse aviso não chegava.",
        papeis: ["receptionist", "unit_manager", "clinical_coordinator"],
      },
      {
        tipo: "aviso",
        texto:
          "Se algum desses avisos não puder ser entregue, a tela agora diz isso (o ato vale do mesmo jeito) — aí é só avisar a pessoa pelo chat.",
        papeis: ["planner_dentist", "receptionist"],
      },
    ],
  },
  {
    versao: "0.341.1",
    data: "2026-10-22",
    migracao: null,
    titulo: "Painel da rede: as abas em colunas, com a linha Rede no topo",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "As abas Contas a pagar, Recebíveis, Fluxo de caixa e DRE do Painel da rede viraram tabelas em colunas. A primeira linha, Rede, traz o total nas mesmas colunas das unidades, e a coluna principal mostra quanto cada unidade representa da rede. No celular a tabela rola para o lado, com o nome da unidade fixo.",
        papeis: ["finance_franchisor"],
        manual: "O Painel da rede por área",
      },
    ],
  },
  {
    versao: "0.341.0",
    data: "2026-10-22",
    migracao: null,
    titulo: "Painel da rede por área: contas a pagar, recebíveis, caixa e DRE, unidade por unidade",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O Painel da rede ganhou abas: Contas a pagar, Recebíveis, Fluxo de caixa e DRE. Cada uma mostra o total da rede e todas as unidades na ordem de atenção, com uma cor e a frase que explica a cor. O mês escolhido no alto vale para todas as abas.",
        papeis: ["finance_franchisor"],
        manual: "O Painel da rede por área",
      },
      {
        tipo: "novidade",
        texto:
          "No DRE da rede a cor compara a margem de cada unidade com a margem da rede: verde puxa para cima, amarelo puxa para baixo, vermelho é prejuízo. O valor em reais aparece ao lado.",
        papeis: ["finance_franchisor"],
        manual: "O Painel da rede por área",
      },
      {
        tipo: "novidade",
        texto:
          "\"Abrir na unidade\": no Painel da rede, nos Recebíveis da rede e no Consolidado, o botão entra na unidade e abre o relatório do mesmo assunto e do mesmo mês. Uma faixa no alto do Financeiro traz o \"Voltar para a rede\", que devolve à mesma aba e ao mesmo mês.",
        papeis: ["finance_franchisor"],
        manual: "O Painel da rede por área",
      },
    ],
  },
  {
    versao: "0.340.1",
    data: "2026-10-21",
    migracao: null,
    titulo: "Financeiro da Franqueadora trabalha no financeiro das unidades",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O Financeiro da Franqueadora passa a ver, no \"Trabalhar na clínica\", as unidades do escopo dele: escolhendo a unidade, ele lança contas a pagar, dá baixas e concilia o financeiro dela. Antes só a Franqueadora aparecia, e o financeiro das unidades ficava fora do alcance.",
        papeis: ["finance_franchisor"],
        manual: "Financeiro da Franqueadora",
      },
    ],
  },
  {
    versao: "0.340.0",
    data: "2026-10-21",
    migracao: "0315",
    titulo: "Prontuário: evolução que tranca, adendo, linha do tempo e prontuário completo",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "A evolução clínica tranca quando o atendimento é concluído (sem atendimento, no fim do dia). Para corrigir depois, use o botão Adendo na própria anotação: o texto e o motivo ficam logo abaixo da original, que não muda.",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "aviso",
        texto:
          "Documento clínico emitido (receita, atestado, declaração, orientação) e anamnese preenchida não podem mais ser alterados. Errou um documento? Emita outro.",
        papeis: ["dentist", "clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "novidade",
        texto:
          "Na ficha do cliente, a aba Linha do tempo reúne tudo o que foi registrado no atendimento clínico (avaliações, diagnóstico, planos, sessões, evolução, adendos, documentos), e o botão \"ver o odontograma neste dia\" mostra a boca como estava em qualquer data.",
        papeis: ["dentist", "clinical_coordinator", "planner_dentist", "unit_manager"],
        manual: "Na ficha do cliente: a aba Odontograma",
      },
      {
        tipo: "novidade",
        texto:
          "Prontuário completo: o Gerente da unidade (e o Admin) gera, na aba Linha do tempo, o prontuário do paciente para imprimir ou salvar em PDF — com fotos e radiografias — sempre escolhendo o motivo. Cada geração e cada abertura ficam registradas.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.339.0",
    data: "2026-10-20",
    migracao: "0314",
    titulo: "Odontograma na execução: o dente de cada sessão e o que foi feito",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Cada sessão do tratamento mostra o dente (\"Implante — Dente 46 · Sessão 2 de 3\") na ficha, no atendimento de hoje e na tela Atendimento.",
        papeis: ["dentist", "clinical_coordinator", "receptionist", "unit_manager"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "novidade",
        texto:
          "O odontograma passa a mostrar o que foi FEITO: na última sessão daquele dente, o procedimento sai do vermelho e entra em azul (implante, restauração, coroa…), e o achado que ele tratou no mesmo lugar (ex.: a cárie da face restaurada) sai do vermelho e fica no histórico como \"tratado em\".",
        papeis: ["dentist", "clinical_coordinator", "planner_dentist", "commercial_consultant", "unit_manager"],
        manual: "Na ficha do cliente: a aba Odontograma",
      },
      {
        tipo: "novidade",
        texto:
          "Durante o atendimento, a aba Desenvolvimento Clínico mostra o odontograma do atendimento, e quem atende pode sugerir um achado novo no dente; o Planner decide.",
        papeis: ["dentist", "clinical_coordinator", "planner_dentist"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "aviso",
        texto:
          "O Coordenador Clínico passa a escrever o Desenvolvimento Clínico e a dar baixa nas sessões nos atendimentos em que ele é o profissional. O Admin Master que não é o Admin Principal deixa de escrever evolução e de concluir atendimento (continua vendo tudo).",
        papeis: ["clinical_coordinator"],
        manual: "6.4. Dentista (executor)",
      },
      {
        tipo: "correcao",
        texto:
          "Concluir o atendimento ficou só para quem atendeu: antes, quando ninguém tinha chamado o paciente pelo painel, outro dentista da unidade conseguia concluir o atendimento de um colega.",
        papeis: ["dentist"],
        manual: "6.4. Dentista (executor)",
      },
    ],
  },
  {
    versao: "0.338.0",
    data: "2026-10-20",
    migracao: "0313",
    titulo: "Odontograma na apresentação, aceite dente a dente e orçamento impresso",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A apresentação ganhou o slide \"O seu odontograma\": o desenho da boca do cliente, com o que o plano faz em vermelho e a lista por dente. A proposta também vem por dente. Quando o plano tem alternativas aprovadas, o botão \"Mostrar alternativa\" acrescenta cada uma, com o seu desenho e o seu total — a apresentação abre só na principal.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "aviso",
        texto:
          "As anotações clínicas do Coordenador saíram da apresentação e do deck do Gamma: são registro interno. O cliente vê o diagnóstico do plano, o odontograma e as considerações do planejamento.",
        papeis: ["commercial_consultant", "clinical_coordinator"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "Na negociação, cada caixinha mostra o dente (\"Selante — 16 (O)\") e, ao lado, o odontograma do aceite: tocar no dente marca ou desmarca o que ele aceitou. O que ficou de fora aparece em cinza tracejado.",
        papeis: ["commercial_consultant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "Orçamento impresso: botão \"Orçamento\" na negociação e \"Imprimir orçamento para assinar\" no fechamento. Traz o desenho do que foi aceito, os procedimentos por dente, o total, o pagamento, o que ficou de fora e a validade. Por enquanto é ele o papel que o cliente assina.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "Regras Comerciais: novo campo \"Validade do orçamento impresso (dias)\", na rede e por unidade. Em branco, vale 15 dias.",
        papeis: [],
        manual: "Admin Master",
      },
      {
        tipo: "correcao",
        texto:
          "Quando uma versão nova do plano é aprovada, a negociação ainda aberta da versão anterior é encerrada como \"Substituída por nova versão do plano\" e o Consultor recomeça na nova. Venda já aceita não muda. E as sessões não nascem mais de versão substituída que não foi vendida.",
        papeis: ["commercial_consultant", "planner_dentist"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.337.0",
    data: "2026-10-20",
    migracao: "0312",
    titulo: "Odontograma: achado a tratar em vermelho; plano só pelo Planner e pelo titular",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No odontograma, o achado que pede tratamento (cárie, fratura, lesão…) aparece em vermelho já no diagnóstico. Quais situações são \"a tratar\" o Admin ajusta em Administração → Odontograma → Situações.",
        papeis: ["planner_dentist", "clinical_coordinator", "dentist", "unit_manager", "commercial_consultant"],
        manual: "Na ficha do cliente: a aba Odontograma",
      },
      {
        tipo: "aviso",
        texto:
          "Montar e enviar o plano de tratamento passou a ser só do Dentista Planner e do Admin Principal. Os demais Admin Master continuam vendo o plano (com os preços), sem editar.",
        papeis: [],
        manual: "Admin Master",
      },
    ],
  },
  {
    versao: "0.336.0",
    data: "2026-10-20",
    migracao: "0311",
    titulo: "Odontograma: o plano por dente (dente, faces e região em cada procedimento)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No plano de tratamento, cada procedimento diz onde acontece: toque nos dentes (e nas faces) ou escolha a região ou a arcada. Vários dentes viram um item por dente. O sistema recusa o que não cabe no dente e avisa quando a situação não combina (ex.: restauração em dente ausente) — aí só entra com motivo. Cada opção mostra o odontograma com o que ela planeja em vermelho.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "aviso",
        texto:
          "Enviar o plano para aprovação passou a exigir o diagnóstico por dente finalizado (sem sugestão pendente) e o dente ou a região de cada procedimento que se marca na boca. O preço de cada item congela no envio, pelo preço do dia.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "Plano enviado ou aprovado não se edita por caminho nenhum: para mudar, \"Criar nova versão\". A anterior continua valendo até a nova ser aprovada; depois fica como \"substituída\", guardada para consulta. A Apresentação usa sempre a versão que vale.",
        papeis: ["planner_dentist", "commercial_consultant", "clinical_coordinator"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "correcao",
        texto:
          "Preços no plano: o Gerente da unidade passa a ver o preço de cada item (antes só os totais); o Coordenador vê só os totais também na Apresentação (antes ela mostrava o preço item a item).",
        papeis: ["unit_manager", "clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.335.0",
    data: "2026-10-20",
    migracao: "0310",
    titulo: "Odontograma: o diagnóstico por dente (Coordenador sugere, Planner define)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na avaliação e na reavaliação (passo 3 do roteiro), o Coordenador marca no desenho o que encontrou em cada dente — escolhe o dente (ou uma região), a face e a situação. A marca é uma sugestão, aparece tracejada e pode ser desfeita até o Planner decidir. Quando o Planner finaliza, chega um aviso com o resumo.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "No Centro de Planejamento, o Planner aceita, ajusta ou rejeita cada sugestão do Coordenador, marca direto e finaliza o diagnóstico da rodada. A fila ganhou o filtro \"Com sugestões a definir\" e o cockpit avisa quando o diagnóstico ainda está a definir (por enquanto só aviso).",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "aviso",
        texto:
          "Diagnóstico finalizado não muda mais: as marcas, as considerações e as fotos e exames daquela rodada ficam trancados (os botões de editar e apagar somem). Correção depois, só por adendo, com motivo.",
        papeis: ["clinical_coordinator", "planner_dentist"],
        manual: "Na ficha do cliente: a aba Odontograma",
      },
      {
        tipo: "melhoria",
        texto:
          "A aba Odontograma da ficha passou a mostrar as marcas (definidas e sugestões), com o filtro Todos / Só definidos / Só sugestões, o diagnóstico de cada rodada e o histórico de quem marcou e decidiu.",
        papeis: ["planner_dentist", "clinical_coordinator", "dentist", "unit_manager", "commercial_consultant"],
        manual: "Na ficha do cliente: a aba Odontograma",
      },
    ],
  },
  {
    versao: "0.334.0",
    data: "2026-10-20",
    migracao: null,
    titulo: "Odontograma: o desenho na ficha do cliente",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A ficha do cliente ganhou a aba Odontograma (entre Clínico e Desenvolvimento Clínico) e uma miniatura no cabeçalho: o desenho da boca, dente a dente, com as faces de cada um. Ele abre na dentição da idade (decídua, mista ou permanente) e dá para trocar nos botões. Por enquanto é só o desenho — marcar o que foi encontrado em cada dente chega na próxima etapa.",
        papeis: ["planner_dentist", "clinical_coordinator", "dentist", "unit_manager", "commercial_consultant"],
        manual: "Na ficha do cliente: a aba Odontograma",
      },
    ],
  },
  {
    versao: "0.333.0",
    data: "2026-10-20",
    migracao: "0309",
    titulo: "Procedimentos: o preço passa a ter data (reajuste agendado e histórico)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Ao mudar o preço de um procedimento (da rede, da unidade ou no reajuste em massa), o Admin escolhe a partir de quando ele vale: hoje vale na hora; data futura fica agendada e o sistema troca o preço sozinho na madrugada do dia. Cada procedimento mostra os reajustes agendados e o histórico de preço.",
        papeis: [],
        manual: "Admin Master",
      },
    ],
  },
  {
    versao: "0.332.0",
    data: "2026-10-19",
    migracao: "0308",
    titulo: "Odontograma: a base (dentes, faces, regiões, situações e regras)",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Nova tela Administração → Odontograma, só para o Admin Master: as situações do dente (as 5 da TUSS e as da Risarte), as faces de cada dente, os dentes de cada região e a regra clínica de cada procedimento (onde se marca, o que impede, o que exige e o que muda no dente depois de realizado). É a base do odontograma, que chega nas próximas versões.",
        papeis: [],
        manual: "Admin Master",
      },
    ],
  },
  {
    versao: "0.331.1",
    data: "2026-10-19",
    migracao: null,
    titulo: "Certificação: as tarefas da ASB",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na certificação, a lista de tarefas da ASB oferecia ações que o sistema não deixa a ASB fazer (registrar chegada, chamar paciente, anamnese, fotos e exames, profissional responsável e desfecho) — uma missão com elas não teria como ser cumprida. Saíram, e entraram: pedidos de material para a franqueadora e locais, entradas no estoque, material enviado para uso, inventários, ajustes de saldo e indicações pedidas.",
        papeis: ["asb"],
        manual: "O portão: por que o sistema real começa fechado",
      },
    ],
  },
  {
    versao: "0.331.0",
    data: "2026-10-19",
    migracao: "0307",
    titulo: "Procedimentos: lista por especialidade, com o que falta em cada um",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A lista de Procedimentos virou blocos por especialidade, que abrem e fecham. Cada procedimento é um cartão com uma linha de resumo (preço, tempo, sobra depois do material e do repasse, e em quantos planos entrou nos últimos 90 dias); clicar abre os detalhes.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "Cada procedimento diz o que falta para estar pronto para o orçamento (preço, tempo, pilar ou repasse), e o botão \"Só os com pendência\" mostra apenas os incompletos.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "melhoria",
        texto:
          "Os procedimentos inativos ficam numa seção própria no fim da lista, em cinza e riscados, com o botão Reativar à vista — não se misturam mais com os ativos.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.330.0",
    data: "2026-10-19",
    migracao: "0306",
    titulo: "Procedimentos: o catálogo é do Admin; o Planner sugere",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "O Dentista Planner passou a consultar o catálogo de Procedimentos: cadastrar, alterar, precificar e importar procedimentos é só do Admin Master. O Planner continua editando direto as sessões de cada procedimento.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "aviso",
        texto:
          "No orçamento do plano, o item é sempre um procedimento do catálogo, com o nome e o preço do catálogo — o \"item personalizado\" e o preço digitado saíram. Ao copiar um plano antigo, um item personalizado que ele tivesse não é copiado.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "Sugestão de procedimento novo: quando o catálogo não tem o que o caso pede, o Planner sugere (nome, especialidade, pilar, sessões, tempo e justificativa) e o Admin Master aprova e cadastra, pede mais informações ou recusa — com aviso no sino nas duas pontas.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
    ],
  },
  {
    versao: "0.329.1",
    data: "2026-10-19",
    migracao: null,
    titulo: "Problemas: o destaque da linha ocupa a linha inteira",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na lista de Problemas, o fundo das linhas com \"Resposta nova\" (e o do passar o mouse) parava logo depois do texto, cada linha num tamanho. Agora ocupa a linha inteira.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.329.0",
    data: "2026-10-19",
    migracao: "0305",
    titulo: "Certificação: a mesma função em duas unidades é uma missão só",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quem foi convocado na mesma função em duas unidades (dentista em Cambé e em Londrina, por exemplo) vê um quadro só, com as duas unidades. Aceitar começa nas duas e cumprir vale para as duas, com um certificado. Antes eram duas missões medindo o mesmo trabalho.",
        papeis: "todos",
        manual: "O portão: por que o sistema real começa fechado",
      },
    ],
  },
  {
    versao: "0.328.0",
    data: "2026-10-19",
    migracao: "0304",
    titulo: "Certificação: todas as missões no Início, e quem está no Início relata e vê o sino",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quem tem mais de uma missão (funções diferentes, em unidades diferentes) vê um quadro para cada uma, com a função e a unidade no título e o seu próprio \"Aceitar\". Antes só a convocação mais recente aparecia, e a outra não tinha como ser aceita.",
        papeis: "todos",
        manual: "O portão: por que o sistema real começa fechado",
      },
      {
        tipo: "correcao",
        texto:
          "Quem ainda não tem o sistema real liberado consegue relatar um problema pela boia: o relato vai para a unidade da ficha. Antes a boia pedia para escolher uma unidade no menu lateral, que no Início não existe.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "melhoria",
        texto:
          "O sino aparece também para quem ainda está só no Início, com os avisos da certificação (convocação, missão cumprida, aguardando aprovação).",
        papeis: "todos",
        manual: "O portão: por que o sistema real começa fechado",
      },
    ],
  },
  {
    versao: "0.327.0",
    data: "2026-10-19",
    migracao: "0303",
    titulo: "Certificação: aviso ao ser convocado, a equipe e o acompanhamento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quem é convocado para a certificação recebe um aviso no sino. A missão aparece no Início do sistema REAL (no treino o quadro não aparece) — é lá que se aceita e acompanha; a missão se cumpre trabalhando no treino.",
        papeis: "todos",
        manual: "O portão: por que o sistema real começa fechado",
      },
      {
        tipo: "novidade",
        texto:
          "Na certificação coletiva, o Início mostra a sua equipe: cada colega da unidade, a situação dele e quanto já fez — e quantos já cumpriram, porque a unidade só abre quando todos cumprirem.",
        papeis: "todos",
        manual: "O portão: por que o sistema real começa fechado",
      },
      {
        tipo: "novidade",
        texto:
          "Em Administração → Certificação, o quadro \"Acompanhamento da certificação\" junta todas as turmas abertas: cada equipe e cada pessoa, com a situação e o progresso, filtros e \"Medir agora\".",
        papeis: [],
        manual: "O portão: por que o sistema real começa fechado",
      },
    ],
  },
  {
    versao: "0.326.0",
    data: "2026-10-17",
    migracao: "0302",
    titulo: "Conciliação paga conta a pagar, e o relatório de contas pagas",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na Conciliação, uma saída do banco com o mesmo valor de uma conta a pagar em aberto ganha o botão \"Pagar conta\": a conta recebe a baixa com a data do extrato e a linha fica conciliada, de uma vez. A janela do \"Lançar\" avisa quando existe conta a pagar daquele valor — lançar de novo contaria a despesa duas vezes.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "melhoria",
        texto:
          "Ao lançar uma linha do extrato, a tela diz em que mês ela entra na DRE: o mês da linha, não o de hoje. Uma linha de setembro lançada em outubro está na DRE de setembro.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "Em Contas a pagar, o \"Relatório de contas pagas\" (PDF e planilha) lista o que foi pago pela data do pagamento — fornecedor, conta, forma, multa e juros e se já foi conferido com o banco.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.325.0",
    data: "2026-10-16",
    migracao: "0301",
    titulo: "Conciliação: casar vários de uma vez, transferência e aviso contra duplicar",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na Conciliação, o botão \"Vários\" casa uma linha do extrato com vários lançamentos do sistema — o depósito da maquininha, que é a soma das vendas menos as taxas. Só concilia quando a soma bate no centavo.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "O botão \"Transferência\" registra resgate, aplicação ou transferência entre contas da própria clínica: fica no saldo do banco e não entra na DRE como receita nem despesa. Antes o único jeito era ignorar a linha, e o saldo deixava de bater.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "melhoria",
        texto:
          "Ao lançar uma linha do extrato que parece já estar no sistema (mesmo valor, data perto), a janela avisa e oferece \"Conciliar com este\" — o recebimento do paciente nasce na baixa da parcela e só é casado aqui, nunca lançado de novo.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "correcao",
        texto:
          "A Conciliação lê o extrato e os lançamentos inteiros — antes parava nas primeiras 1.000 linhas de cada um, e os saldos podiam sair incompletos sem aviso.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.324.0",
    data: "2026-10-16",
    migracao: "0300",
    titulo: "Nota fiscal: as parcelas ficam claras e a nota se paga de uma vez",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "As contas a pagar de uma nota fiscal passam a dizer qual parcela são — \"Compra de material — NF 2852836 · parcela 1/12 (17 itens)\". Elas são as parcelas que o fornecedor pôs na nota, não os produtos divididos; o valor real de cada produto está no estoque. As contas antigas foram corrigidas.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "Em Contas a pagar, \"Pagar a nota\" dá baixa de uma vez em todas as parcelas em aberto de uma nota, com a mesma data e forma.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "novidade",
        texto:
          "Ao importar o XML da nota, dá para trocar as parcelas antes de confirmar: como veio na nota, à vista ou em várias vezes, com a forma de pagamento anotada em cada conta.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.323.0",
    data: "2026-10-16",
    migracao: "0299",
    titulo: "O grupo do teste coletivo volta a salvar",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Em Administração → Certificação, escolher QUEM participa da liberação coletiva (por cargo ou por pessoa) falhava sempre com \"As regras foram salvas, mas o grupo não\". Depois da atualização 0299, o grupo salva.",
        papeis: [],
        manual: "O portão: por que o sistema real começa fechado",
      },
    ],
  },
  {
    versao: "0.322.0",
    data: "2026-10-16",
    migracao: "0298",
    titulo: "A importação do extrato bancário volta a funcionar",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Importar o extrato na Conciliação (OFX ou CSV) falhava para todo arquivo com \"Não foi possível importar o extrato.\" — era defeito do sistema, não do arquivo. Depois da atualização 0298, importa.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "correcao",
        texto:
          "Os acentos das descrições do extrato saem certos em qualquer banco: o sistema reconhece sozinho se o arquivo veio em UTF-8 (como o do Inter) ou em Latin-1. Uma linha com data que não existe fica de fora, contada no aviso, em vez de derrubar a importação inteira.",
        papeis: ["finance_franchisor", "unit_manager"],
        manual: "2.3. A porta do Financeiro",
      },
    ],
  },
  {
    versao: "0.321.0",
    data: "2026-10-15",
    migracao: null,
    titulo: "Totais completos, agenda do recesso, busca em mais listas e a ajuda das telas",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Relatórios, Centro de Planejamento e Planos de Tratamento passam a somar todos os registros: antes, acima de 1.000, a conta parava em 1.000 sem aviso. Se uma parte não puder ser lida, a tela mostra um aviso vermelho em vez de um número pela metade.",
        papeis: "todos",
        manual: "10.6. \"Não foi possível conferir … Nada foi alterado\"",
      },
      {
        tipo: "correcao",
        texto:
          "Num dia de recesso (ou férias coletivas, evento, treinamento, manutenção) com horário avulso liberado, a agenda passa a aceitar só a janela do avulso — antes aceitava o horário inteiro do dia. A lista de próximos horários segue a mesma regra.",
        papeis: ["receptionist", "sdr", "unit_manager"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "Mais listas longas ganharam a busca: a pessoa nos filtros da Auditoria, o procedimento no plano, na venda direta e nos benefícios do PPR+, o dentista na avaliação de qualidade e nos filtros da ficha, e o profissional no filtro do Atendimento.",
        papeis: "todos",
        manual: "7.5. Listas com busca",
      },
      {
        tipo: "novidade",
        texto:
          "O botão ? da barra de cima passa a ter o passo a passo da Agenda, do Atendimento, da Jornada e da ficha do cliente.",
        papeis: "todos",
        manual: "A barra de cima",
      },
    ],
  },
  {
    versao: "0.320.0",
    data: "2026-10-15",
    migracao: "0297",
    titulo: "Coordenador e ASB em Compras e Estoque",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Onde a matriz de permissões liga, o Coordenador Clínico e o ASB passam a montar e enviar a lista de compras da unidade, e o ASB a dar entrada no estoque e fazer o inventário — antes a tela mostrava só consulta. Receber o pedido, registrar nota de compra, mínimo e kits continuam com o gerente.",
        papeis: ["clinical_coordinator", "asb", "unit_manager"],
        manual: "8. Fluxos principais de uso",
      },
    ],
  },
  {
    versao: "0.319.0",
    data: "2026-10-15",
    migracao: "0295",
    titulo: "O sistema no celular, e a Jornada com todos os clientes",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No celular, a tela não rola mais para o lado: o menu da esquerda fica escondido e abre pelo botão ☰ (fecha sozinho ao escolher um item), e tema, alertas, novidades e manual ficam no botão ⋯ da barra de cima. Em computador e tablet nada muda.",
        papeis: "todos",
        manual: "7.2. Barra lateral (o menu)",
      },
      {
        tipo: "correcao",
        texto:
          "A Jornada passa a mostrar todos os clientes: antes, acima de 1.000, os mais recentes de cada fase deixavam de aparecer sem aviso. Se a leitura falhar, a tela diz isso em vez de aparecer vazia.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.318.0",
    data: "2026-10-15",
    migracao: "0294",
    titulo: "Compras: quem aprova, e a ajuda de cada tela",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na barra de cima, o botão ? abre ao lado o passo a passo da tela em que você está: para que serve, quem faz, os passos com o nome dos botões e o que costuma confundir. Começa pelas telas de Compras; nas outras, ele avisa que o passo a passo ainda está sendo escrito e oferece o manual.",
        papeis: "todos",
        manual: "A barra de cima",
      },
      {
        tipo: "melhoria",
        texto:
          "A compra da própria Franqueadora passa a ser aprovada pelo Financeiro da Franqueadora (antes só o Admin conseguia, porque a Franqueadora não tem gerente). Nas unidades nada muda: aprova o gerente.",
        papeis: ["finance_franchisor", "purchaser", "unit_manager"],
        manual: "8. Fluxos principais de uso",
      },
      {
        tipo: "melhoria",
        texto:
          "Na tela Aprovar compra, quem não aprova vê na coluna Decisão quem decide (antes aparecia só um traço). E o manual ganhou o passo a passo de Compras: pedir, negociar, aprovar e receber, com quem faz cada passo.",
        papeis: ["finance_franchisor", "purchaser", "unit_manager", "franchisee", "franchisor_staff"],
        manual: "8. Fluxos principais de uso",
      },
    ],
  },
  {
    versao: "0.317.0",
    data: "2026-10-14",
    migracao: null,
    titulo: "Seta para voltar à tela anterior",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na barra de cima, à esquerda, uma seta ← volta para a tela em que você estava, do jeito que ela estava (a mesma aba, os mesmos filtros) — sem precisar passar pelo Início. Apagada, quer dizer que não há tela anterior nesta aba.",
        papeis: "todos",
        manual: "A barra de cima",
      },
      {
        tipo: "correcao",
        texto:
          "O Painel de compras, aberto pela Franqueadora, passou a ter o link \"← Compras\" no alto, como já tinha para as unidades.",
        papeis: ["finance_franchisor", "purchaser", "franchisor_staff"],
      },
    ],
  },
  {
    versao: "0.316.0",
    data: "2026-10-14",
    migracao: null,
    titulo: "Listas longas com busca em Compras, Estoque e Financeiro",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Nas telas de Compras, Estoque e Financeiro, as listas de fornecedor, item do estoque, conta do plano de contas, centro de custo e procedimento abrem com um campo \"Digite para procurar…\" no alto: digite parte do nome (sem precisar de acento) e escolha com Enter ou com o clique.",
        papeis: ["finance_franchisor", "purchaser", "unit_manager", "franchisor_staff", "franchisee", "clinical_coordinator", "tsb", "asb"],
        manual: "7.5. Listas com busca",
      },
    ],
  },
  {
    versao: "0.315.0",
    data: "2026-10-14",
    migracao: null,
    titulo: "Jornada: a marca de agendamento abre a agenda",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Na Jornada, clicar no próximo agendamento do cartão abre a agenda no dia dele. Clicar em \"Sem agendamento\" abre a agenda com o Novo agendamento já preenchido com o cliente (para quem agenda: Recepção e SDR); as outras funções só abrem a agenda.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.314.0",
    data: "2026-10-14",
    migracao: null,
    titulo: "Jornada: cada cartão diz se o cliente tem agendamento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na Jornada, cada cartão mostra o próximo agendamento do cliente (dia, hora e tipo) ou, em amarelo, \"Sem agendamento\" — em todas as fases. Conta o horário marcado ou confirmado de hoje em diante, em qualquer unidade; cancelado e falta não contam.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.313.0",
    data: "2026-10-14",
    migracao: "0293",
    titulo: "A apresentação comercial termina quando o trabalho termina",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Concluir a venda (contrato + pagamento) passou a encerrar sozinho o atendimento da apresentação. Antes ele ficava aberto, e o consultor não conseguia chamar o próximo cliente (\"o profissional já está em atendimento\").",
        papeis: ["commercial_consultant", "commercial_assistant", "receptionist"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "Mover o cartão para Follow-up também encerra o atendimento da apresentação que estava acontecendo — a apresentação acabou, mesmo sem venda.",
        papeis: ["commercial_consultant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "correcao",
        texto:
          "A tela de Atendimento passou a mostrar todo atendimento em andamento, de qualquer dia — inclusive a apresentação marcada para amanhã que foi iniciada hoje, com o selo \"Marcado para\". E a recusa \"o profissional já está em atendimento\" agora diz com quem e de quando é o atendimento aberto.",
        papeis: ["receptionist", "commercial_consultant", "unit_manager"],
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.312.0",
    data: "2026-10-14",
    migracao: null,
    titulo: "Financeiro, Estoque e Compras: a tela diz quem pode gravar",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Configuração financeira (multa e juros), centros de custo, cadastro de item do estoque e lista de compras deixavam preencher e só recusavam no Salvar para quem a função não permite gravar. Agora essas telas abrem só para consulta para essas pessoas, com o aviso de quem faz.",
        papeis: ["franchisor_staff", "clinical_coordinator", "asb"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "melhoria",
        texto:
          "Contas a pagar, Fornecedores e Conciliação passaram a dizer, para quem só consulta, quem lança: o Gerente da unidade, o Financeiro da Franqueadora ou o Admin Master.",
        papeis: ["franchisor_staff", "franchisee"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "melhoria",
        texto:
          "O Fluxo de caixa, quando não há conta bancária, aponta onde ela se cadastra: em Financeiro → Conciliação.",
        papeis: ["unit_manager", "finance_franchisor", "franchisee", "franchisor_staff"],
        manual: "2.3. A porta do Financeiro",
      },
      {
        tipo: "aviso",
        texto:
          "Admin: ligar na tela de Permissões uma ação marcada com \"o banco também decide\" para uma função que o banco não aceita abre a tela só para consulta. Para lançar no Financeiro, no Estoque e nas Compras da Franqueadora, a função certa é Financeiro da Franqueadora.",
        papeis: [],
        manual: "13b. Para o Admin Master: alterar permissões",
      },
    ],
  },
  {
    versao: "0.311.0",
    data: "2026-10-14",
    migracao: "0292",
    titulo: "Permissões: tornar padrão, ver por função ou por permissão",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Admin: na tela de Permissões, a permissão marcada como \"diferente do padrão\" ganhou o botão Tornar padrão (e há também Tornar tudo padrão). O que está valendo vira o padrão: o aviso some e o Voltar ao padrão passa a voltar para essa escolha. Ninguém ganha nem perde acesso ao tornar padrão.",
        papeis: [],
        manual: "13b. Para o Admin Master: alterar permissões",
      },
      {
        tipo: "melhoria",
        texto:
          "Admin: a tela de Permissões ficou em três visões — Por função (uma função de cada vez, com chaves de liga/desliga), Por permissão (quem tem e quem não tem) e a Grade completa —, com busca, filtro por grupo e \"só as diferentes do padrão\".",
        papeis: [],
        manual: "13b. Para o Admin Master: alterar permissões",
      },
      {
        tipo: "aviso",
        texto:
          "Admin: marcar uma permissão não grava mais sozinho. O que mudou fica numa barra no rodapé, com a lista das alterações, até você clicar em Salvar (ou Descartar).",
        papeis: [],
        manual: "13b. Para o Admin Master: alterar permissões",
      },
    ],
  },
  {
    versao: "0.310.0",
    data: "2026-10-13",
    migracao: null,
    titulo: "Planejamento Anual: horas possíveis × horas trabalhadas, com ocupação",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No Planejamento Anual, liberar um horário avulso passou a AUMENTAR as horas possíveis de trabalho, e fechar a agenda (da unidade toda ou de uma sala) passou a REDUZIR. Antes a estimativa só olhava os dias da semana, o almoço, os feriados fechados e os períodos planejados da unidade.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "novidade",
        texto:
          "O Planejamento Anual ganhou o quadro Horas possíveis × horas trabalhadas: horas de funcionamento, horas de cadeira, horas agendadas, horas trabalhadas e o percentual de ocupação, com o passo a passo da conta, o que aconteceu na agenda (faltas, atendimentos sem desfecho) e a tabela mês a mês. Dá para escolher o período (De/Até) ou usar os atalhos: o ano, este mês, mês passado e do início do ano até hoje.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "aviso",
        texto:
          "Hora trabalhada, nesse quadro, é o tempo marcado na agenda de cada atendimento CONCLUÍDO. Atendimento de dia que já passou e ficou sem desfecho (ninguém concluiu, nem marcou falta) não conta como trabalhado e aparece numa linha própria — concluir os atendimentos no sistema é o que faz a ocupação dizer a verdade.",
        papeis: ["unit_manager", "receptionist"],
        manual: "6.6. Gerente de Unidade",
      },
      {
        tipo: "correcao",
        texto:
          "A estimativa de horas do Planejamento Anual não descontava o recesso, o evento ou o treinamento lançado pela REDE, embora a agenda da unidade ficasse fechada nesses dias. Agora desconta, e mostra a linha separada.",
        papeis: ["unit_manager"],
        manual: "6.6. Gerente de Unidade",
      },
    ],
  },
  {
    versao: "0.309.0",
    data: "2026-10-13",
    migracao: "0291",
    titulo: "Quem está online: na barra de cima e na Auditoria",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Admin: a barra de cima ganhou um desenho de antena com o número de pessoas online. Um clique abre a lista de quem está com o sistema aberto agora — online ou ausente —, com a função, a unidade, em qual tela a pessoa está, a hora em que entrou e a última atividade. Só o Admin Master vê.",
        papeis: [],
        manual: "A barra de cima",
      },
      {
        tipo: "novidade",
        texto:
          "Admin: a Auditoria ganhou a aba Online agora, com quatro listas: quem está online, quem está ausente (sistema aberto, parado há mais de 5 minutos), quem entrou hoje e já saiu, e quem tem acesso e ainda não entrou hoje. O Painel de uso passou a mostrar esses quatro números no alto.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
      {
        tipo: "aviso",
        texto:
          "Admin: o sistema passou a registrar em qual tela cada pessoa está — só o módulo (Agenda, Prontuários, Financeiro), nunca o endereço nem qual paciente. Isso aparece apenas para o Admin Master, em Quem está online.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
    ],
  },
  {
    versao: "0.308.0",
    data: "2026-10-13",
    migracao: "0290",
    titulo: "Auditoria: painel de uso do sistema e filtros por unidade e por função",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Admin: a Auditoria abre agora no Painel de uso. Ele mostra quem mais acessou, quem ficou mais tempo conectado, quem mais teve atividade, quem menos interagiu, quem menos acessou e quem está há mais tempo sem entrar — e aponta sozinho o que merece atenção: acesso criado e nunca usado, quem parou de entrar, quem caiu de uso, quem deixa a tela aberta, e quem exportou ou excluiu muito.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
      {
        tipo: "novidade",
        texto:
          "Admin: o painel também mostra quantas pessoas entraram por dia, a média de uso por função e por unidade (para comparar a pessoa com quem faz o mesmo trabalho) e em que dias e horários o sistema é mais usado.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
      {
        tipo: "novidade",
        texto:
          "Admin: o Painel e o Relatório de atividade ganharam os filtros por unidade e por função. A planilha sai com o mesmo recorte.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
      {
        tipo: "correcao",
        texto:
          "Admin: o tempo \"parado\" estava inflado. Quem saía sem clicar em Sair e só voltava no dia seguinte tinha a noite inteira contada como tempo parado. Agora o acesso conta até a última atividade (ou até o clique em Sair). Vale nas abas Acessos e O dia de uma pessoa, no Relatório de atividade e no Painel.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
      {
        tipo: "correcao",
        texto:
          "Admin: o Relatório de atividade passou a ler todas as linhas. Com muita gente e um período longo ele podia mostrar um total cortado, sem avisar.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
    ],
  },
  {
    versao: "0.307.0",
    data: "2026-10-09",
    migracao: "0289",
    titulo: "Relatório de atividade: os números de cada pessoa, por dia, com planilha",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Admin: a Auditoria ganhou a aba Relatório de atividade. Escolha o período e veja, por pessoa, em quantos dias ela entrou, quanto tempo ficou em uso e quanto ficou parada, quantas vezes caiu por inatividade, quantas ações fez nas telas e quantas inclusões, alterações e exclusões. Há também a leitura dia a dia, e a lista de quem tem acesso e não entrou nenhuma vez no período.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
      {
        tipo: "novidade",
        texto:
          "Admin: o botão Baixar planilha (Excel) leva o relatório para uma planilha já formatada, com o tempo em minutos (para somar e ordenar) e a linha de total. Cada planilha baixada fica registrada na própria Auditoria.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
    ],
  },
  {
    versao: "0.306.1",
    data: "2026-10-09",
    migracao: null,
    titulo: "Manual corrigido: Dentista e Planner não veem o Estoque",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O manual dizia que o Dentista e o Dentista Planner enxergavam o Estoque. Não enxergam, e é de propósito: quem mexe em material é o Coordenador, a TSB e a ASB. Nada mudou na tela — o sistema já funcionava assim desde 28/09; o texto é que estava errado.",
        papeis: ["dentist", "planner_dentist"],
        manual: "Perfis, papéis e funções",
      },
    ],
  },
  {
    versao: "0.306.0",
    data: "2026-10-09",
    migracao: "0288",
    titulo: "A Auditoria mostra o que mudou: antes e depois, em todos os cadastros",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "Toda inclusão, alteração e exclusão passou a ser registrada pelo próprio sistema, com o conteúdo de antes e de depois e o nome de quem fez. Vale para todos os cadastros (clientes, agenda, planos, financeiro, estoque, Empresarial, Indica +Risos). Não muda nada no seu dia a dia — só fica registrado.",
        papeis: "todos",
        manual: "Segurança e boas práticas",
      },
      {
        tipo: "novidade",
        texto:
          "Admin: a Auditoria ganhou quatro abas. Alterações (o que mudou, campo a campo, com antes e depois), Ações (o que cada pessoa fez nas telas), Acessos (um registro por login) e O dia de uma pessoa (tudo o que alguém fez num dia, em ordem, com o tempo em uso e parado). Dá para filtrar por pessoa, por tipo de cadastro, por período e pelo código ou nome do registro.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
      {
        tipo: "melhoria",
        texto:
          "Admin: na Auditoria, tudo aparece em português — os nomes dos cadastros, dos campos e dos valores (fase, função, situação, dinheiro, datas). Antes, a maior parte dos tipos de registro aparecia com o código em inglês.",
        papeis: [],
        manual: "Para o Admin Master: a Auditoria",
      },
    ],
  },
  {
    versao: "0.305.0",
    data: "2026-10-09",
    migracao: "0287",
    titulo: "O sistema desconecta por inatividade e pede login a cada dia",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "O sistema passou a desconectar sozinho depois de um tempo sem uso (60 minutos como padrão; o Admin pode definir outro tempo por função). Dois minutos antes aparece a pergunta \"Você ainda está aí?\" — qualquer clique mantém você conectado. Salve o que estiver digitando antes de sair da mesa.",
        papeis: "todos",
        manual: "Mapeamento da interface",
      },
      {
        tipo: "aviso",
        texto:
          "Um login por dia: o acesso vale para a data em que foi feito. No primeiro clique do dia seguinte o sistema pede a senha de novo, e a tela de login diz o motivo.",
        papeis: "todos",
        manual: "Mapeamento da interface",
      },
      {
        tipo: "melhoria",
        texto:
          "Em atendimento com a gravação da consulta ligada, o sistema não desconecta — nem por inatividade, nem pela virada do dia.",
        papeis: ["clinical_coordinator", "dentist"],
        manual: "Mapeamento da interface",
      },
      {
        tipo: "novidade",
        texto:
          "Admin: a Auditoria ganhou o quadro Acessos (um registro por login, com dia, entrada, saída e motivo, tempo em uso, tempo parado, navegador e endereço de internet), e Administração ganhou a tela Sessão e inatividade, para definir o tempo de cada função. A entrada e a saída do sistema passaram a ser gravadas na trilha.",
        papeis: [],
        manual: "Mapeamento da interface",
      },
    ],
  },
  {
    versao: "0.304.0",
    data: "2026-10-07",
    migracao: "0286",
    titulo: "O tratamento começa com o que o cliente comprou; sequência em todas as opções",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quando o tratamento começa, as sessões passam a sair da opção que o cliente comprou — principal ou alternativa — e só dos procedimentos que ele levou. Antes saíam sempre da opção principal, mesmo quando a alternativa era a comprada, e incluíam o que ficou de fora numa compra parcial.",
        papeis: ["planner_dentist", "clinical_coordinator", "dentist", "receptionist", "unit_manager", "commercial_consultant"],
        manual: "Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "Planner: \"Atendimentos e sequência\" agora tem uma aba para cada opção do plano. Configure também as alternativas — vale a da opção que o cliente comprar.",
        papeis: ["planner_dentist"],
        manual: "Dentista Planner",
      },
      {
        tipo: "novidade",
        texto:
          "Planner: o atendimento com mais de uma sessão ganhou o campo \"Tempo do atendimento\". Digite o total e o sistema reparte entre as sessões, em vez de acertar uma por uma.",
        papeis: ["planner_dentist"],
        manual: "Dentista Planner",
      },
    ],
  },
  {
    versao: "0.303.0",
    data: "2026-10-07",
    migracao: null,
    titulo: "Aprovar o plano: os botões à vista e o caminho até eles",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Coordenador: ao abrir um plano que aguarda a sua aprovação, as opções de tratamento já vêm abertas, com os botões Aprovar opção e Reprovar opção à vista no fim de cada uma. Antes vinham recolhidas e era preciso clicar na setinha para os botões aparecerem.",
        papeis: ["clinical_coordinator"],
        manual: "Coordenador Clínico",
      },
      {
        tipo: "correcao",
        texto:
          "O cartão \"Planos aguardando sua aprovação\", no Início, levava o Coordenador a uma tela que é só do Planner e o devolvia ao Início. Agora abre Planos de Tratamento, já no filtro Aguardando aprovação.",
        papeis: ["clinical_coordinator"],
        manual: "Coordenador Clínico",
      },
      {
        tipo: "melhoria",
        texto:
          "Em Planos de Tratamento, \"Ficha\" e \"Ver plano\" abrem o prontuário direto na aba Plano.",
        papeis: ["clinical_coordinator", "unit_manager", "planner_dentist", "franchisee"],
        manual: "Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.302.0",
    data: "2026-10-05",
    migracao: null,
    titulo: "O \"Abrir\" do aviso abre o prontuário — e na aba certa",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na tela de Notificações, o \"Abrir\" de um aviso ainda não lido só marcava o aviso como lido e não saía do lugar. Agora ele abre de primeira (o botão mostra \"Abrindo…\" enquanto marca).",
        papeis: "todos",
        manual: "A barra de cima",
      },
      {
        tipo: "melhoria",
        texto:
          "O aviso sobre um cliente abre o prontuário na aba do assunto: \"Pedido respondido\" em Pedidos, \"Plano aprovado\" em Plano, \"Sessão atrasada\" em Sessões & Procedimentos, renegociação em Financeiro, compartilhamento e transferência em Histórico, mudança de fase em Jornada. Vale também para os avisos que já estavam na sua lista.",
        papeis: "todos",
        manual: "A barra de cima",
      },
    ],
  },
  {
    versao: "0.301.0",
    data: "2026-09-28",
    migracao: null,
    titulo: "O alerta da anamnese diz o que foi marcado",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O alerta da anamnese deixou de dizer só \"Condição de saúde relevante marcada\": agora mostra o que foi marcado (ex.: Diabetes, AIDS) e o que foi escrito no \"Especifique\" (ex.: qual remédio causa alergia) — no prontuário e no cockpit do Planner.",
        papeis: ["clinical_coordinator", "planner_dentist", "dentist", "unit_manager"],
        manual: "Coordenador Clínico",
      },
      {
        tipo: "melhoria",
        texto:
          "A leitura da anamnese ficou mais organizada: cada seção em um bloco, pergunta e resposta lado a lado, e em vermelho só o que pede atenção. É a mesma no prontuário e no Planner.",
        papeis: ["clinical_coordinator", "planner_dentist", "dentist", "unit_manager"],
        manual: "Dentista Planner",
      },
    ],
  },
  {
    versao: "0.300.0",
    data: "2026-09-27",
    migracao: "0285",
    titulo: "A avaliação termina no cockpit, e o áudio vai junto",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Enviar ao Centro de Planejamento (e Concluir a reavaliação) agora para a gravação e espera o áudio ser salvo antes de enviar — o Planner recebe o caso com o áudio. E encerra o atendimento seja quem for que tenha chamado o paciente.",
        papeis: ["clinical_coordinator"],
        manual: "Coordenador Clínico",
      },
      {
        tipo: "melhoria",
        texto:
          "No Atendimento, avaliação e reavaliação não se concluem mais pelo painel: o cartão tem \"Abrir avaliação\", e o Chamar já abre o Cockpit de Avaliação. Para a avaliação interrompida, há \"Encerrar sem enviar\", com motivo.",
        papeis: ["clinical_coordinator"],
        manual: "Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.299.1",
    data: "2026-09-27",
    migracao: null,
    titulo: "O Comercial vê quando a apresentação está confirmada",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "No Comercial, o cartão \"A apresentar\" e a ficha do cliente mostram o selo verde \"Confirmado\" quando a Recepção confirmou a presença na apresentação. Sem o selo, a apresentação está marcada mas ainda não foi confirmada.",
        papeis: ["commercial_consultant"],
        manual: "Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.299.0",
    data: "2026-09-27",
    migracao: null,
    titulo: "Confirmar a presença do paciente direto no Atendimento",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No Atendimento, o cartão \"A chegar\" ganhou o botão Confirmar: quando o paciente confirma que vem, um clique registra — sem ir à agenda. Quem já confirmou aparece com o selo verde \"Confirmado\".",
        papeis: ["receptionist"],
        manual: "Recepcionista",
      },
    ],
  },
  {
    versao: "0.298.1",
    data: "2026-09-27",
    migracao: null,
    titulo: "Conferências automáticas mais honestas",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "As conferências feitas antes de cada atualização ficaram mais rigorosas: a varredura das telas deixou de dar falha (ou aprovação) para perfis que ainda estão com o sistema real fechado, e a conferência de tipos passou a olhar também os testes. Nada muda nas telas.",
        papeis: [],
      },
    ],
  },
  {
    versao: "0.298.0",
    data: "2026-09-27",
    migracao: "0284",
    titulo: "Início cancelado ou falta: o aviso de agendar volta para a recepção",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Se o início do tratamento for cancelado ou o paciente faltar, e ele não tiver outro início agendado, o aviso \"Fechamento! Iniciar tratamento\" volta para a recepção, dizendo o motivo. Remarcar a data não traz o aviso.",
        papeis: ["receptionist"],
        manual: "Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "Nos avisos de agendar, cada cliente aparece uma vez só, mesmo quando recebeu dois pedidos.",
        papeis: ["receptionist"],
        manual: "Recepcionista",
      },
    ],
  },
  {
    versao: "0.297.0",
    data: "2026-09-27",
    migracao: "0283",
    titulo: "Os avisos de agendar só saem quando o agendamento existe",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Os avisos \"Fechamento! Iniciar tratamento\" e \"Agendar apresentação comercial\" agora têm um botão só por cliente, Abrir agenda, e somem sozinhos quando o início do tratamento ou a apresentação é agendado — por qualquer caminho. \"Já agendei\" e \"Marcar todos como agendados\" deixaram de existir: apagavam o aviso sem conferir a agenda. Fechar só adia 15 minutos.",
        papeis: ["receptionist"],
        manual: "Recepcionista",
      },
    ],
  },
  {
    versao: "0.296.1",
    data: "2026-09-27",
    migracao: null,
    titulo: "Mais uma conferência automática contra contagens que falham",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O sistema ganhou mais uma conferência automática, feita antes de cada atualização: nenhuma ação pode tratar uma contagem que falhou como se fosse zero. Ela achou um caso no termo de inclusão do Empresarial, já corrigido. Nada muda nas telas.",
        papeis: [],
      },
    ],
  },
  {
    versao: "0.296.0",
    data: "2026-09-26",
    migracao: "0282",
    titulo: "Custos, repasses, estoque e financeiro só da unidade que você enxerga",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Os números de custo, repasse por nível, estoque e configuração financeira de uma unidade passaram a ser entregues só a quem enxerga aquela unidade (quem tem função nela, a Franqueadora com escopo sobre ela, a rede e o Admin). As telas já mostravam só a sua unidade; o que mudou é que o sistema também recusa pedidos feitos por fora das telas. Nada muda no seu dia a dia.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.295.1",
    data: "2026-09-26",
    migracao: null,
    titulo: "Certificação: a fila de aprovação e a lista de turmas voltaram a abrir",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Admin Master: em Administração → Certificação, a fila \"Aguardando a sua aprovação\" e a lista de turmas não carregavam desde a atualização anterior — apareciam avisos de \"não foi possível ler\". Corrigido.",
        papeis: [],
      },
      {
        tipo: "melhoria",
        texto:
          "Quem ainda não tem o sistema real liberado passa a ler \"Sua unidade ainda está fechada no sistema real\" no Início, em vez de \"Nenhuma clínica cadastrada ainda\"; e, com a missão cumprida esperando o Admin, a unidade aparece como \"Aguardando a aprovação do Admin\".",
        papeis: "todos",
        manual: "Quando você cumpre a missão",
      },
    ],
  },
  {
    versao: "0.295.0",
    data: "2026-09-26",
    migracao: "0281",
    titulo: "Missão cumprida abre o sistema real",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quando você cumpre a missão de certificação no treino, o sistema real passa a abrir sozinho nas unidades onde você tem aquela função — ou depois da aprovação do Admin, conforme a configuração da rede. Na reciclagem, o acesso suspenso volta sozinho ao concluir.",
        papeis: "todos",
        manual: "Quando você cumpre a missão",
      },
      {
        tipo: "novidade",
        texto:
          "O cartão da missão no Início ganhou o botão \"Conferir minha missão\": fez o último item no treino, clique e saiba na hora.",
        papeis: "todos",
        manual: "Quando você cumpre a missão",
      },
      {
        tipo: "novidade",
        texto:
          "Admin Master: em Administração → Certificação, a fila \"Aguardando a sua aprovação\" mostra quem cumpriu, com os números atingidos, para aprovar uma pessoa ou a unidade inteira de uma vez.",
        papeis: [],
        manual: "Quando você cumpre a missão",
      },
    ],
  },
  {
    versao: "0.294.3",
    data: "2026-09-26",
    migracao: "0280",
    titulo: "Nenhuma conta interna responde mais para quem não está logado",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Mais de cem contas internas do sistema podiam ser acionadas por fora, sem login — entre elas a busca de paciente por CPF e a baixa de cobrança do Empresarial. Foram fechadas para quem não está logado. Dar baixa, suspender empresa por atraso, anonimizar colaboradores antigos e ativar ou restaurar titular passaram a conferir, também no banco, se quem pede tem permissão para isso.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.294.2",
    data: "2026-09-26",
    migracao: "0279",
    titulo: "Contas internas do financeiro, do comercial e da reciclagem fechadas para fora do sistema",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Dezessete contas internas do sistema — entre elas o fluxo de caixa e o ponto de equilíbrio das unidades, os alertas financeiros e a suspensão de acesso da reciclagem — podiam ser acionadas por fora do sistema, sem login. Foram fechadas. Nada muda nas telas.",
        papeis: [],
      },
    ],
  },
  {
    versao: "0.294.1",
    data: "2026-09-26",
    migracao: "0278",
    titulo: "Fechada uma porta interna da liberação por unidade",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Uma conta interna da liberação por unidade podia ser consultada por fora do sistema, sem login. Ela foi fechada. Nada muda nas telas.",
        papeis: [],
      },
    ],
  },
  {
    versao: "0.294.0",
    data: "2026-09-26",
    migracao: "0277",
    titulo: "Unidade fechada passa a estar fechada também por dentro do sistema",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quando o sistema real está fechado numa unidade para você, ele agora fica fechado por completo — não só nas telas. Antes, quem soubesse acessar o banco de dados por fora das telas ainda conseguia ver dados daquela unidade. Nada muda no seu dia a dia: as unidades liberadas funcionam exatamente como antes.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.293.0",
    data: "2026-09-26",
    migracao: "0276",
    titulo: "O sistema real passa a abrir por unidade, pela função que você tem nela",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O sistema real abre em cada unidade pela função que você tem nela. Cumpriu a missão de uma função, ela vale em todas as unidades onde você tem essa função; funções diferentes têm missões diferentes, e cada uma libera a sua unidade sem esperar a outra. Quem já trabalhava continua trabalhando.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "aviso",
        texto:
          "Unidade ainda fechada deixa de aparecer na sua lista de unidades — e o Início mostra qual é, com a função e o motivo (aguardando a missão, ou aguardando o grupo da unidade).",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "novidade",
        texto:
          "Admin Master: na ficha do Risartano, aba Acesso, o bloco 'Sistema real em cada unidade' mostra cada unidade aberta ou fechada e por quê, com 'Liberar sem missão' (motivo obrigatório) e 'Retirar liberação'.",
        papeis: [],
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.292.0",
    data: "2026-09-26",
    migracao: null,
    titulo: "Quando não consegue conferir, o sistema para — em vez de adivinhar",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Várias travas do sistema, quando não conseguiam conferir alguma coisa por uma falha momentânea, seguiam em frente como se a resposta fosse zero. Na cobrança mensal do Empresarial, isso podia cobrar a mesma empresa duas vezes no mês; no cadastro de titulares e dependentes, o limite contratado deixava de valer. Agora, quando não consegue conferir, o sistema não faz nada e avisa: 'Não foi possível conferir … Nada foi alterado — tente de novo'.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "PPR+: ao incluir ou retirar um dependente, se a mensalidade não puder ser recalculada naquele momento, ela fica com o valor anterior e aparece um aviso. Antes, nesse caso, ela era gravada como se não houvesse dependente nenhum — e a adesão passava a cobrar menos, sem ninguém saber.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "Cadastro de cliente sem CPF e cadastro de Risartano: se a busca por cadastro repetido falhar, o sistema não cadastra — antes, podia criar a mesma pessoa duas vezes.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Na cobrança mensal do Empresarial, uma empresa que não pôde ser conferida aparece na lista de PULADAS, com o motivo. Nada foi gerado para ela: basta rodar de novo.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.291.0",
    data: "2026-09-26",
    migracao: "0275",
    titulo: "Certificação: turma para várias unidades ou para a rede toda",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Ao abrir uma turma, dá para escolher uma unidade, várias, ou marcar 'Rede toda' de uma vez. Com muitas unidades, há uma busca pelo nome. A turma continua sendo uma só, com um código só.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Mesmo numa turma da rede toda, cada unidade é liberada quando o SEU grupo cumprir a missão — uma unidade não fica esperando a outra.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Unidade que já está numa turma aberta aparece desabilitada, com o código da turma. Ela só pode entrar em outra quando aquela for encerrada.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Três ações novas para as metas, valendo para todas as funções: problemas relatados, sugestões enviadas e mensagens no chat. A tela recomenda meta baixa (1) para as três.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "Na lista de turmas, o progresso de cada pessoa é medido quando você abre a unidade — assim a tela continua rápida mesmo com a rede inteira numa turma só.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.290.0",
    data: "2026-09-26",
    migracao: null,
    titulo: "Certificação: agora você vê o seu progresso na missão",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Depois de aceitar a missão, o cartão na tela de Início passa a mostrar o seu progresso: cada critério com uma barra e quanto falta — '3 de 5 cadastros', '1 de 3 check-ins'. A contagem é feita no ambiente de treino e só considera o que você fez depois de clicar em começar.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Em Administração → Certificação, a lista de cada turma mostra o progresso de quem já começou, critério por critério.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Se o sistema não conseguir falar com o ambiente de treino naquele momento, ele diz isso — em vez de mostrar zero. O seu trabalho não se perde: ele está no treino e volta a aparecer quando a medição responder. E a missão nunca é dada por cumprida enquanto algum critério não puder ser conferido.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Fazer mais do que o exigido num critério não compensa outro. Vinte cadastros não ensinam a fazer check-in: cada critério precisa ser atingido.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.289.0",
    data: "2026-09-26",
    migracao: "0274",
    titulo: "Reciclagem: manter o acesso, dar prazo, ou suspender",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Ao abrir uma turma de reciclagem, o Admin Master escolhe o que acontece com o acesso ao sistema real: a pessoa continua trabalhando normalmente, continua até uma data limite, ou é suspensa na hora até concluir.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Na opção com prazo, quem não concluir até a data escolhida fica sem acesso ao sistema real automaticamente, de madrugada. O prazo aparece na tela de Início da pessoa desde o dia da convocação — ninguém é surpreendido.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Encerrar a turma devolve o acesso de todo mundo que ela tinha suspendido. E o sistema nunca devolve acesso a quem estava bloqueado por outro motivo — só desfaz o que ele mesmo fez.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Suspender só existe na reciclagem. Em turma de novatos a pessoa ainda não tem acesso ao sistema real, então a opção nem aparece.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.288.0",
    data: "2026-09-26",
    migracao: "0273",
    titulo: "A missão só começa quando você aceita",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A certificação deixou de valer o tempo todo. Agora você usa o ambiente de treino à vontade para aprender, sem nada ser contado. Quando for convocado, aparece um aviso no Início com o que você precisa cumprir — e a contagem só começa quando você clicar em 'Aceitar e começar a missão'.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "O que você fizer no treino ANTES de aceitar a missão não conta. Isso é de propósito: o treino existe para errar sem medo, e ninguém deve evitar usá-lo achando que está gastando a chance.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "O Admin Master abre turmas por unidade em Administração → Certificação. O sistema monta a lista sozinho, pulando quem já tem certificação, e ele confere antes de convocar.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Existe o tipo 'reciclagem', para quando o sistema mudar muito e a equipe toda precisar reaprender. Quem já é certificado CONTINUA trabalhando no sistema real enquanto refaz a missão — ninguém perde o acesso por causa da reciclagem.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "Na configuração das metas, agora se MARCA quais critérios fazem parte da missão, em vez de deduzir pelo número. Marcou, vale; desmarcou, não vale.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.287.0",
    data: "2026-09-25",
    migracao: null,
    titulo: "Certificação: 79 ações para escolher, cada uma explicada",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A tela de Certificação passou de 42 para 79 ações contáveis. Entraram a venda direta, o PPR+, as renegociações, o ciclo de compras da unidade, o financeiro do dia a dia e o funil do Empresarial.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "Cada ação agora explica três coisas: o que exatamente é contado, EM QUAL TELA a pessoa faz aquilo, e se aquilo depende de outra pessoa ter feito algo antes. Serve para escolher o número sem adivinhar.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "As ações vêm separadas em 'trabalho do dia a dia' e 'acontece de vez em quando'. As do dia a dia ficam à vista; as outras abrem num clique — a recepcionista sozinha tem 16 opções.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Se a missão de uma função tiver SÓ ações que dependem de outra pessoa, a tela avisa: quem tiver aquela função pode ficar travado sem ter como resolver sozinho.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.286.0",
    data: "2026-09-25",
    migracao: "0272",
    titulo: "Certificação: 42 ações contáveis e o grupo do teste coletivo",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A tela de Certificação passou a oferecer TUDO o que o sistema consegue contar: 42 ações, distribuídas por 13 funções. Recepção, captação, clínico, planejamento, comercial, gestão da unidade, financeiro, compras e Empresarial — cada função vê só o que ela faz.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Quando a liberação for coletiva, agora se escolhe QUEM participa: por cargo (toda recepcionista e todo coordenador da unidade) ou por pessoa (estas cinco, pelo nome). Sem isso, a unidade inteira poderia ficar travada por causa de uma pessoa de férias.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Grupo coletivo vazio NÃO quer dizer 'todo mundo' — quer dizer configuração incompleta, e a tela avisa. Enquanto ninguém for escolhido, a liberação coletiva não acontece.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "As funções aparecem uma embaixo da outra, e só abrem as que já têm meta definida. As demais ficam a um clique — a tela mostra o que precisa ser conferido sem virar uma lista longa.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.285.0",
    data: "2026-09-25",
    migracao: "0271",
    titulo: "Administração → Certificação: o que cada função cumpre no treino",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Nova tela em Administração → Certificação. Nela o Admin Master define, função por função, o que a pessoa precisa fazer no ambiente de TREINO antes de o riSZon real ser liberado para ela: quantos cadastros, quantos primeiros agendamentos, quantas avaliações, e assim por diante.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Na mesma tela se escolhe como a liberação acontece: se depende só da própria pessoa ou da equipe inteira da unidade, e se o sistema real abre sozinho ao cumprir a missão ou se o Admin Master confirma antes.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "As metas valem para a rede inteira — não existe unidade com régua mais fácil. É o padrão único de entrada no sistema real.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Por enquanto esta tela guarda a definição. A contagem automática do que cada pessoa já fez no treino, e a liberação sozinha, vêm nas próximas entregas — até lá a liberação continua sendo feita à mão em Administração → Ambientes.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.284.0",
    data: "2026-09-25",
    migracao: null,
    titulo: "Nenhuma rotina do sistema apaga dado sem alguém pedir por escrito",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Depois do sumiço dos cadastros no treino, foram conferidas TODAS as rotinas do sistema que conseguem apagar alguma coisa. São duas: a limpeza do banco de treino e a limpeza de arquivos de teste. As duas agora só funcionam se forem pedidas por escrito, e nenhuma delas alcança o ambiente real.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "A rotina que guarda os dados antigos por tempo de lei foi conferida também: ela NÃO apaga nada — ela apaga só o nome e o CPF de quem saiu há muito tempo, mantendo o histórico, como a lei exige.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Daqui em diante, qualquer rotina nova que consiga apagar dado sem pedir autorização trava a entrega do sistema. A garantia deixou de depender de alguém lembrar.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.283.0",
    data: "2026-09-25",
    migracao: null,
    titulo: "Os testes automáticos não apagam mais o ambiente de treino sem avisar",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "Os cadastros feitos no ambiente de TREINO sumiram em 25/09. A causa não foi o sistema: foi a rotina de testes automáticos, que limpa o banco de treino antes de rodar — e ela foi executada naquele dia. O ambiente real nunca esteve em risco: essa rotina é impedida por trava de rodar contra o banco de produção.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "A partir de agora essa limpeza só acontece se for pedida por escrito, e antes de apagar ela mostra quantos registros seriam perdidos. Antes ela apagava calada.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.282.0",
    data: "2026-09-25",
    migracao: null,
    titulo: "A conferência de telas parou de acusar tela que está boa",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A conferência automática das telas (Conferir Telas) às vezes apontava telas que estavam funcionando, e apontava telas diferentes a cada execução. Três consertos: ela passou a dizer exatamente o que viu em vez de supor, a visitar a tela uma segunda vez antes de acusar, e a avisar quando quase tudo falha — porque aí o problema é da conferência, não do sistema.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.280.0",
    data: "2026-09-25",
    migracao: null,
    titulo: "A ficha do Risartano abre por códigos renumerados",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Algumas fichas de Risartano recebem um código renumerado quando a numeração já estava ocupada. Esses códigos não abriam a ficha: o endereço dava página não encontrada, e a lista passava a apontar para a pessoa por um endereço interno em vez do código. Agora o código abre a ficha normalmente, como qualquer outro.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.279.0",
    data: "2026-09-25",
    migracao: null,
    titulo: "Mais datas de um dia antes — agora nas telas que você usa clicando",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O conserto das datas foi até o fim: agenda (dias avulsos, tira de dias, planejamento anual), Atendimento, notificações, cobranças do Empresarial e os relatórios da empresa mostravam a data de um dia antes por alguns instantes ao abrir a tela — e em papel impresso, o dia errado era o que saía.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "O contador de dias do planejamento anual, a checagem de menor de idade e os dias de atraso do PPR também usavam o relógio do servidor. Passaram a usar o calendário brasileiro.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.278.0",
    data: "2026-09-25",
    migracao: null,
    titulo: "Datas de um dia antes: a data de nascimento e as do PPR",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A data de nascimento aparecia um dia antes na ficha do paciente. O sistema montava a data com o relógio do servidor, que trabalha em outro fuso — e a data voltava três horas, caindo na véspera. O mesmo acontecia nos vencimentos e na competência do PPR e nas datas do planejamento anual da agenda. Tudo corrigido.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "A idade do paciente também vinha do relógio do servidor: quem fazia aniversário no dia seguinte já aparecia com a idade nova na véspera, à noite. E a idade detalhada chegava a mostrar dias negativos em algumas combinações de datas.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "No PPR, a mensalidade era marcada como em atraso a partir da noite do dia anterior ao vencimento. Agora o atraso conta no dia seguinte ao vencimento, como manda a regra.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.277.0",
    data: "2026-09-25",
    migracao: null,
    titulo: "Modo escuro: as opções das caixas de seleção, de novo",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No tema escuro, as opções das caixas de seleção continuavam sumindo — a correção de setembro tinha resolvido só metade. Quem desenha aquela lista é o navegador, e ele só usa as cores do tema quando a lista não é transparente; como as nossas eram, ele seguia pintando de branco e a letra clara desaparecia. Agora as opções têm fundo e letra próprios, nos dois temas, em todas as telas do sistema.",
        papeis: "todos",
        manual: "2.1. A cor da tela diz onde você está",
      },
      {
        tipo: "melhoria",
        texto:
          "Passou a existir uma verificação que abre a tela num navegador de verdade e mede se a opção dá para ler. A verificação anterior só lia o código — e por isso não pegou este defeito.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.276.0",
    data: "2026-09-24",
    migracao: null,
    titulo: "O Risarte Empresarial ganhou manual próprio",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quem trabalha com as empresas parceiras tem agora um manual só do programa, dentro do próprio módulo: em Empresarial, botão Manual. Ele explica o caminho inteiro — do primeiro contato com a empresa até a ligação de boas-vindas — e muda junto com o sistema, como o manual geral. O manual do riSZon continua onde estava e agora aponta para ele.",
        papeis: "todos",
        manual: "7. Mapeamento da interface",
      },
    ],
  },
  {
    versao: "0.275.0",
    data: "2026-09-23",
    migracao: null,
    titulo: "O título da seção voltou a aparecer nas telas com seta de voltar",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Treze telas de Compras e do Risarte Empresarial mostravam a seta de voltar OU o nome da seção, nunca os dois — e quem escolhia era o código, sempre a favor da seta. O nome da seção sumia sem ninguém notar. Agora os dois aparecem.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.274.0",
    data: "2026-09-23",
    migracao: null,
    titulo: "Capturar com tempo — agora mostrando a lista aberta de verdade",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A primeira versão disto não funcionava, e o motivo não era o tempo: fotografando só a aba, a lista aberta nunca aparece — ela não é desenho da página, é uma janelinha que o Windows põe por cima. Agora a captura com tempo fotografa a TELA INTEIRA, que é onde a lista existe.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "melhoria",
        texto:
          "Deixou de ser um interruptor para ligar antes: virou o botão Capturar com tempo, que faz tudo. Clique, escolha Tela inteira, e uma contagem grande aparece no alto dizendo Abra agora o que você quer mostrar. São 8 segundos, e a foto sai sozinha.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "aviso",
        texto:
          "Se na hora de autorizar você escolher uma aba ou uma janela em vez de Tela inteira, o print sai sem a lista — e o sistema avisa isso na hora, em vez de deixar você achar que não funcionou.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
    ],
  },
  {
    versao: "0.273.0",
    data: "2026-09-23",
    migracao: null,
    titulo: "Print com a caixa de seleção aberta",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Ao capturar a tela apareceu o botão Esperar 5 s. Ligue antes de clicar em Capturar: você autoriza a foto, o botão faz a contagem, e nesse tempo você reabre a caixa de seleção (ou o menu) que precisa aparecer no print. A foto sai com ela aberta.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "aviso",
        texto:
          "Sem a espera, nenhuma caixa de seleção aparece no print — e isso não é falha do riSZon: para fotografar, o navegador exige um clique e ainda pergunta se pode ver a tela, e as duas coisas fecham qualquer lista aberta. A espera é a única forma de contornar.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
    ],
  },
  {
    versao: "0.272.0",
    data: "2026-09-23",
    migracao: "0270",
    titulo: "A sala de espera acompanha o atendimento clínico",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quem esquecia de apertar Chamar e ia direto atender deixava o paciente preso em Em espera — e depois não conseguia nem concluir o atendimento, porque concluir exige ter chamado. Agora o primeiro registro na ficha (gravação, anamnese, foto ou consideração) chama o paciente sozinho.",
        papeis: ["clinical_coordinator", "dentist"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "Enviar ao Centro de Planejamento — e Concluir a reavaliação — passaram a encerrar o atendimento do dia. Terminou a consulta, o paciente sai da sala de espera sem ninguém precisar voltar ao painel.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "aviso",
        texto:
          "Só entra nisso quem passou pela recepção: se não houve check-in, escrever na ficha não chama ninguém — é o check-in que move a fase do cliente na jornada, e pular isso esconderia a passagem. E abrir a ficha continua não mexendo em nada: olhar não é atender.",
        papeis: "todos",
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.271.0",
    data: "2026-09-23",
    migracao: null,
    titulo: "Responder vários relatos de uma vez",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na tela Problemas, cada relato ganhou uma caixinha de seleção. Escolha os que tratam do mesmo assunto — de telas iguais, do mesmo tema, ou de pessoas diferentes relatando a mesma coisa — e responda todos de uma vez, com a mesma mensagem, situação e versão.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "novidade",
        texto:
          "Com os relatos escolhidos também dá para gerar um texto único com o conjunto inteiro, para pedir a correção de todos de uma vez. Cada relato vai completo, com o contexto de quem abriu.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "aviso",
        texto:
          "A mesma resposta é gravada em cada relato escolhido, e cada pessoa a lê no relato dela — os relatos continuam separados. Se algum não puder receber a resposta, o sistema diz qual e por quê, em vez de dizer só que terminou.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
    ],
  },
  {
    versao: "0.270.0",
    data: "2026-09-22",
    migracao: "0269",
    titulo: "O funil do Comercial e a sala de espera passaram a se falar",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quando a recepção recebe o cliente e o coloca em espera, o cartão dele no funil do Comercial mostra Em espera e há quantos minutos. O consultor passa a ver que tem alguém aguardando por ele, sem ninguém precisar avisar por fora.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "Quando o consultor inicia a apresentação (move o cartão para Acontecendo agora), o cliente vira Em atendimento na tela da recepção sozinho. Ao marcar Apresentado — ou cancelado, ou perdido — o atendimento é concluído automaticamente.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "melhoria",
        texto:
          "O Consultor Comercial deixou de ver o menu Atendimento: o trabalho dele é o funil, e a sala de espera é da recepção. O quadro do Comercial também passou a se atualizar sozinho a cada 45 segundos, para acompanhar o que a recepção faz.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.269.0",
    data: "2026-09-22",
    migracao: "0268",
    titulo: "A agenda do comercial online é dele, não da unidade",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A apresentação comercial é online e não depende mais do horário da unidade: dava para marcar só de segunda a sábado, até as 18h, mesmo com o consultor trabalhando. Agora ela segue a jornada do consultor — inclusive no domingo e à noite, se for o caso dele.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "Em Administração → Agenda do Comercial ficam os dias e horários do atendimento online. Há um padrão da rede (segunda a sábado, 8h às 20h) e, para quem tem jornada diferente, uma configuração própria. Só o Admin Master e a Franqueadora mexem nisso.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "aviso",
        texto:
          "O que ainda impede uma apresentação: férias do próprio consultor, fechamento de agenda que inclua ele, e um horário em que ele já tem outro compromisso. Feriado e dia fechado da unidade não impedem mais — o atendimento é remoto. Consultas presenciais continuam presas à agenda da unidade, como sempre.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.268.0",
    data: "2026-09-22",
    migracao: null,
    titulo: "A faixa de gravação sai do caminho",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A faixa de gravação ocupava a largura toda do rodapé e tapava os botões da tela de avaliação. Agora ela nasce no canto de baixo à direita, é bem menor, e você pode arrastá-la para onde quiser pela alça à esquerda.",
        papeis: "todos",
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "Dá para encolher a faixa no botão do tracinho: ela vira uma etiqueta pequena com o ponto vermelho e o tempo. O sistema guarda no seu computador onde você a deixou e se estava encolhida — na próxima consulta ela já aparece assim.",
        papeis: "todos",
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "aviso",
        texto:
          "A faixa encolhe e se move, mas não fecha: enquanto a consulta está sendo gravada ela continua visível, com o ponto vermelho e o tempo. É o que garante que ninguém seja gravado sem saber.",
        papeis: "todos",
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.267.0",
    data: "2026-09-21",
    migracao: null,
    titulo: "A gravação da consulta começa e termina sozinha",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Ao chamar o paciente para uma avaliação ou reavaliação, a gravação da consulta começa sozinha — e para sozinha quando você conclui o atendimento. Não é mais preciso lembrar de ligar o gravador.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "aviso",
        texto:
          "Enquanto grava, aparece uma faixa no rodapé com o tempo correndo e o botão Parar e salvar. Ela fica visível de propósito, para o paciente saber que a consulta está sendo gravada — e continua lá enquanto você navega pelo sistema, porque a gravação não é interrompida ao trocar de tela.",
        papeis: "todos",
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "melhoria",
        texto:
          "Na primeira vez em cada computador, o navegador pede permissão para usar o microfone. Se a permissão for negada, o sistema avisa em destaque que a consulta NÃO está sendo gravada — antes ele poderia ficar em silêncio.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
    ],
  },
  {
    versao: "0.266.0",
    data: "2026-09-21",
    migracao: null,
    titulo: "Agendamento: procure o paciente digitando",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Ao agendar, o cliente deixou de ser uma lista para rolar: agora você digita o nome, o código do prontuário ou o CPF, e a busca procura em todos os cadastros da unidade. Escolheu errado? O X ao lado do nome troca.",
        papeis: "todos",
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "A lista antiga mostrava no máximo 300 nomes, sem avisar: numa unidade com mais cadastros que isso, o paciente procurado simplesmente não aparecia, e parecia não ter cadastro. Pelo mesmo motivo, abrir a agenda a partir de um aviso às vezes não trazia o paciente já escolhido. Os dois foram corrigidos.",
        papeis: "todos",
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.265.0",
    data: "2026-09-21",
    migracao: null,
    titulo: "Modo escuro: a letra voltou a aparecer",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No modo escuro, ao abrir uma caixa de seleção as opções apareciam apagadas, quase invisíveis. Agora a lista abre escura, como o resto do sistema — e o mesmo conserto vale para o calendário dos campos de data e para a barra de rolagem.",
        papeis: "todos",
        manual: "2.1. A cor da tela diz onde você está",
      },
      {
        tipo: "correcao",
        texto:
          "Na agenda, o nome do paciente e o horário sumiam no modo escuro: os cartões usavam um fundo claro feito para o tema claro. Foram refeitos — a cor continua dizendo a situação do agendamento, agora com a letra legível.",
        papeis: "todos",
        manual: "2.1. A cor da tela diz onde você está",
      },
      {
        tipo: "melhoria",
        texto:
          "O mesmo problema foi procurado no sistema inteiro: mais 20 avisos e cartões (estoque, financeiro, prontuário, atendimento, comercial) ganharam a versão escura. O que sobrou é legível — só fica mais claro que o resto.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.264.0",
    data: "2026-09-21",
    migracao: "0267",
    titulo: "Responder um relato voltou a funcionar; e o print da tela certa",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Em Problemas, responder ou mudar a situação de um relato dizia 'Você não tem permissão para isto.' mesmo para o Admin Master — nos dois ambientes, desde 19/09. Voltou a funcionar, e as regras de sempre continuam: não dá para encerrar um relato sem escrever a resposta que quem relatou vai ler.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "melhoria",
        texto:
          "Relatando pela tela de Problemas, faltava o caminho mais útil: Ir até a tela do problema. Agora ele está lá — o que você já escreveu vai para a barra do rodapé, você navega até a tela com defeito, captura quantas quiser e volta ao relato sem redigitar nada.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
    ],
  },
  {
    versao: "0.263.0",
    data: "2026-09-21",
    migracao: "0266",
    titulo: "A fase do cliente anda sozinha; à mão, só o Admin",
    mudancas: [
      {
        tipo: "aviso",
        texto:
          "O botão de mover o cliente de fase, no quadro da Jornada e na ficha, agora só aparece para o Admin Master. A fase passou a ser consequência do trabalho: ela anda com o check-in, com a venda fechada, com as decisões do fim do tratamento e com os botões do fluxo. Se ela parecer travada, o que falta é um passo — não o botão.",
        papeis: "todos",
        manual: "8. Fluxos principais de uso — Fluxo 2b",
      },
      {
        tipo: "novidade",
        texto:
          "O Coordenador Clínico ganhou o botão Concluir a reavaliação: quando o paciente volta para a revisão e não precisa de plano novo, ele vai direto para o Acompanhamento, sem passar pelo Centro de Planejamento.",
        papeis: ["clinical_coordinator"],
        manual: "6.2. Coordenador Clínico",
      },
      {
        tipo: "novidade",
        texto:
          "O Dentista Planner ganhou o botão Devolver ao Coordenador, com o motivo obrigatório: escolha se o caso volta para a Conversão Clínica (faltou dado) ou para a Reavaliação (precisa ser examinado de novo). O Coordenador recebe o aviso com o que falta — antes o caso voltava sem explicação e voltava igual.",
        papeis: ["planner_dentist"],
        manual: "6.3. Dentista Planner",
      },
      {
        tipo: "melhoria",
        texto:
          "Toda mudança de fase passou a ficar registrada na auditoria dizendo se foi consequência do trabalho ou se foi o Admin movendo à mão.",
        papeis: "todos",
        manual: "8. Fluxos principais de uso — Fluxo 2b",
      },
    ],
  },
  {
    versao: "0.262.0",
    data: "2026-09-21",
    migracao: null,
    titulo: "Seu cadastro aparece no Perfil, e a lista mostra a função prevista",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O Perfil ganhou o bloco Meu cadastro: foto, código, unidade, função, regime de contrato, contato, endereço e os dados pessoais que foram preenchidos no seu cadastro. É só leitura — se algo estiver errado, fale com a gestão da sua unidade.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "correcao",
        texto:
          "Na lista de Risartanos, quem ainda não tem login aparecia como sem função definida mesmo tendo a função escolhida no cadastro. Agora aparece a unidade e a função prevista, marcada como prevista — o que falta é o acesso, não a função.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.261.0",
    data: "2026-09-21",
    migracao: null,
    titulo: "Mensagem pronta para enviar os dados de acesso",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na aba Acesso da ficha do Risartano, o Admin Master encontra agora uma mensagem pronta com o endereço do sistema, o login, a senha provisória e as unidades com a função em cada uma. Dá para copiar, abrir no WhatsApp da pessoa ou mandar por e-mail, sem digitar nada.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "aviso",
        texto:
          "A senha provisória só aparece no momento em que é criada ou redefinida — ela não fica guardada. Se a mensagem sair sem senha, use Redefinir senha para gerar uma nova.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.260.0",
    data: "2026-09-20",
    migracao: "0265",
    titulo: "Boas-vindas nos 3 primeiros acessos, e os textos à vista do Admin",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A mensagem de boas-vindas passou a aparecer nos 3 primeiros acessos de cada pessoa (uma vez por dia), e não só no primeiro: quem chega tem muita coisa nova na frente e fecha a janela sem ler.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "novidade",
        texto:
          "Em Administração → Orientações, o Admin Master passou a ver os textos que o sistema mostra sozinho: a mensagem de boas-vindas (nas duas versões) e o guia do riSZon Treino. É só consulta — serve para saber o que a equipe está recebendo.",
        papeis: "todos",
        manual: "13b. Para o Admin Master: alterar permissões",
      },
    ],
  },
  {
    versao: "0.259.1",
    data: "2026-09-20",
    migracao: null,
    titulo: "Quem ainda está só no Início também relata problemas",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quem ainda não tem o sistema real liberado não conseguia abrir a tela de Problemas nem relatar — e é justamente quem está treinando que mais tropeça. Agora a boia aparece na barra de cima, a tela de Problemas abre, e a unidade do relato vem da ficha da pessoa.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
    ],
  },
  {
    versao: "0.259.0",
    data: "2026-09-20",
    migracao: null,
    titulo: "O painel de relatos conta os dois ambientes",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O painel de indicadores dos relatos passou a somar o sistema e o treino num número só — inclusive o tempo médio e o tempo mediano de resposta. Há botões para ver só o sistema ou só o treino quando a pergunta for essa.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
    ],
  },
  {
    versao: "0.258.0",
    data: "2026-09-20",
    migracao: "0264",
    titulo: "Relatar problema é igual nos dois ambientes",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Relatar um problema no riSZon Treino agora conta como relatar no sistema: a lista de Problemas do sistema real mostra os relatos dos dois ambientes, com o selo Treino, e você acompanha tudo num lugar só.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "novidade",
        texto:
          "O relato que nasceu no treino abre na mesma tela do sistema real, com a conversa e os anexos. O Admin responde dali mesmo, e quem relatou lê a resposta no treino, onde relatou.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "melhoria",
        texto:
          "O número da boia passou a somar os dois ambientes: respostas novas e relatos esperando, venham do treino ou do sistema.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
    ],
  },
  {
    versao: "0.257.0",
    data: "2026-09-19",
    migracao: null,
    titulo: "Tela de novidades com busca, e a Administração recolhe",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A tela de Início ficou mais curta: em vez de todas as entregas, ela mostra as três últimas. A lista completa agora tem tela própria, com busca por palavra, filtro por tipo e por ano, e páginas — pelo botão Ver todas as novidades ou pelo ícone de brilho na barra de cima.",
        papeis: "todos",
        manual: "15.1. Novidades",
      },
      {
        tipo: "melhoria",
        texto:
          "No menu da esquerda, o bloco Administração agora abre e fecha num clique, e vem fechado — são onze telas de configuração que o dia a dia não usa. O sistema lembra a sua escolha, e numa tela de administração o bloco abre sozinho.",
        papeis: "todos",
        manual: "7.2. Barra lateral (o menu)",
      },
    ],
  },
  {
    versao: "0.256.0",
    data: "2026-09-19",
    migracao: "0263",
    titulo: "Boas-vindas no primeiro login e o guia do treino",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Quem entra no riSZon pela primeira vez é recebido com uma mensagem de boas-vindas: o que é o sistema, qual é o próximo passo (para quem está começando, o riSZon Treino), onde trocar a senha e onde está o Manual. Aparece uma vez só.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "novidade",
        texto:
          "A tela de Início do riSZon Treino ganhou um guia: é o mesmo sistema com dados de mentira, fique à vontade para testar tudo — inclusive o caminho errado — e ele continua disponível para tirar dúvidas mesmo depois do treinamento. Lembrete importante: nunca use dados de pacientes reais no treino.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.255.1",
    data: "2026-09-19",
    migracao: null,
    titulo: "Quem ainda está só no Início consegue sair",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quem ainda não tem o sistema real liberado entrava na tela de Início e não tinha como sair — o botão Sair ficava no menu lateral, que nessa tela não aparece. Agora, no alto da tela, há o Perfil (para trocar a senha) e o botão Sair.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "correcao",
        texto:
          "Ao criar um acesso, desmarcar o riSZon Treino ou o Risarte Academy não tinha efeito — a pessoa ficava liberada do mesmo jeito. Agora o que fica desmarcado fica sem acesso.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.255.0",
    data: "2026-09-19",
    migracao: "0262",
    titulo: "Outros Admins, sempre abaixo do Admin Principal",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O dono do sistema passou a ser o Admin Principal e pode tornar outras pessoas Admin, pelo botão Tornar Admin na aba Acesso da ficha do Risartano.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "aviso",
        texto:
          "Um Admin faz tudo no sistema, mas não altera o acesso de outros Admins nem o do Admin Principal — login, senha, funções e ambientes de um Admin só o Admin Principal muda. Só ele também dá ou tira o Admin de alguém.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.254.2",
    data: "2026-09-19",
    migracao: null,
    titulo: "No treino, a ficha diz onde se altera o cadastro",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No treino, o rodapé da ficha do Risartano dizia que quem edita é a gestão da unidade. Agora diz a verdade: a ficha é uma cópia do sistema real, e a alteração se faz lá.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.254.1",
    data: "2026-09-19",
    migracao: null,
    titulo: "Sincronizar o treino não para mais em fichas antigas de lá",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O botão Sincronizar treino agora parava com o aviso \"gravar a ficha no treino\": fichas de teste criadas no treino antes da mudança usavam os mesmos números (RIS-000001…) das fichas do sistema real. Agora a ficha antiga do treino ganha o final -TREINO e a do sistema real entra com o número certo. Nada é apagado.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.254.0",
    data: "2026-09-18",
    migracao: "0261",
    titulo: "No treino, a equipe é cópia do sistema real",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Risartanos, logins, funções, ambientes e permissões agora se cadastram e se alteram só no sistema real. O treino recebe uma cópia sozinho, a cada alteração: lá você encontra a mesma equipe, com as mesmas fichas e os mesmos acessos.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "aviso",
        texto:
          "No treino, as telas Risartanos e Matriz de permissões são só para consulta — para todo mundo, inclusive o Admin Master. Um aviso no alto da tela diz isso e mostra a hora da última cópia.",
        papeis: "todos",
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "aviso",
        texto:
          "Senha, nome e telefone se trocam no Perfil do sistema real e passam a valer no treino também. Dentro do treino essa troca não é feita.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "aviso",
        texto:
          "No treino, o nível de carreira do dentista (Financeiro → Repasses) continua sendo definido lá mesmo, como as tabelas de repasse: ele não vem do sistema real e a cópia não apaga o que você definiu.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "novidade",
        texto:
          "Em Administração → Ambientes, o Admin vê quando foi a última cópia para o treino e tem o botão Sincronizar treino agora. Se alguma alteração não chegar lá, a tela Risartanos avisa.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.253.2",
    data: "2026-09-17",
    migracao: null,
    titulo: "A faixa do treino não some mais ao rolar a tela",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "No ambiente de treino, a faixa amarela ficava só no alto da página e sumia assim que você rolava — e aí nada na tela dizia que aquele não era o sistema de verdade. Agora ela fica grudada no topo o tempo todo, com a barra de cima e o menu logo abaixo dela.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.253.1",
    data: "2026-09-17",
    migracao: null,
    titulo: "Ir e voltar entre os ambientes sem encher o navegador de abas",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Os atalhos do Início abriam uma aba nova a cada clique — em poucas idas e voltas o navegador ficava cheio de abas do mesmo sistema. Agora cada ambiente tem a SUA aba: clicar de novo volta para a que já está aberta, em vez de criar outra.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.253.0",
    data: "2026-09-17",
    migracao: "0259",
    titulo: "Um login, três ambientes: sistema, treino e Academy",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A tela de Início virou o ponto de partida dos três ambientes: dela você entra no riSZon Treino (para aprender sem medo de errar) e no Risarte Academy (cursos, vídeos e provas), com o mesmo login.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "novidade",
        texto:
          "Quem ainda não foi liberado no sistema do dia a dia já pode entrar: vê a tela de Início com os atalhos do treino e do Academy, e mais nada. É por aí que começa o treinamento de quem chega.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "novidade",
        texto:
          "Na ficha do Risartano, aba Acesso, cada pessoa tem os três ambientes com Liberar/Retirar. Liberar o treino cria o login dela lá, com o mesmo e-mail — e o sistema mostra a senha provisória do treino para você anotar.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.6. Os três ambientes",
      },
      {
        tipo: "novidade",
        texto:
          "O Perfil ganhou Minha senha: você troca a sua senha informando a atual, e a nova passa a valer também no ambiente de treino.",
        papeis: "todos",
        manual: "2.6. Os três ambientes",
      },
    ],
  },
  {
    versao: "0.252.0",
    data: "2026-09-17",
    migracao: null,
    titulo: "Cadastro do Risartano: máscara ao digitar, função e abas",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "CPF, CEP e WhatsApp agora mostram os pontos e traços enquanto você digita, e não só depois de salvar. Número a mais ou a menos salta aos olhos na hora.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "novidade",
        texto:
          "O cadastro passou a pedir a função da pessoa na unidade, e é ela que chega pronta na hora de liberar o acesso. As especialidades só aparecem quando a função é Dentista.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "novidade",
        texto:
          "A ficha virou duas abas: Cadastro e Acesso. A aba Acesso traz também as unidades e a situação, e a ficha do login já vem preenchida (e-mail, função e uma senha provisória sugerida) — o Admin só confere e libera.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "aviso",
        texto:
          "Não se cria acesso sem cadastro completo: enquanto faltar algum dado, a aba Acesso diz o que falta em vez de oferecer o login. E liberar acesso numa unidade diferente da unidade do cadastro passa a exigir uma autorização na hora, registrada na auditoria.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.251.0",
    data: "2026-09-17",
    migracao: null,
    titulo: "Risartanos e acesso ao sistema viraram uma tela só",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "As telas Risartanos e Usuários (acesso) viraram uma só: Risartanos. Cada pessoa é uma linha, e abrir a linha mostra o cadastro, as unidades e o acesso ao sistema na mesma ficha — não é mais preciso olhar duas telas para saber se alguém que saiu ainda entra no sistema.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "melhoria",
        texto:
          "A lista avisa quem precisa de decisão: quem saiu da equipe e continua com login aparece em vermelho, no topo, como \"Login ainda ativo\". Quem entra no sistema sem ficha de Risartano aparece como \"Cadastro incompleto\", com o botão de completar.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
      {
        tipo: "aviso",
        texto:
          "Quem pode o quê não mudou: criar login, redefinir senha e mudar função continuam sendo do Admin Master; gerente, franqueado e Franqueadora/RH cuidam do cadastro e agora enxergam o acesso, sem poder alterá-lo. O endereço /admin/usuarios deixou de existir — o caminho é Risartanos.",
        papeis: ["unit_manager", "franchisee", "franchisor_staff"],
        manual: "2.5. Risartanos: a equipe e o acesso na mesma ficha",
      },
    ],
  },
  {
    versao: "0.250.0",
    data: "2026-09-17",
    migracao: "0258",
    titulo: "Painel de indicadores dos relatos",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A tela de Problemas ganhou o Painel de indicadores: problemas relatados × solucionados, sugestões por parte do sistema × implantadas, respostas enviadas, tempo até a primeira resposta e até concluir, o que está esperando há mais tempo, e as unidades e pessoas que mais contribuem para melhorar o sistema.",
        papeis: [
          "unit_manager",
          "franchisee",
          "franchisor_staff",
          "finance_franchisor",
          "purchaser",
        ],
        manual: "15.2. Problemas",
      },
      {
        tipo: "aviso",
        texto:
          "Gerente e franqueado veem os números da própria unidade, sem ranking de pessoas. A rede inteira e o ranking de pessoas ficam com o Admin Master e a Franqueadora.",
        papeis: ["unit_manager", "franchisee"],
        manual: "15.2. Problemas",
      },
    ],
  },
  {
    versao: "0.249.0",
    data: "2026-09-17",
    migracao: null,
    titulo: "Print da tela onde o problema está — mesmo que seja outra tela",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O botão de captura fotografava sempre a tela onde o relato estava aberto. Agora há três caminhos: Capturar esta tela; Ir até a tela do problema (o painel vira uma barra no rodapé, você navega pelo sistema e captura onde o problema está); e Outra aba ou janela (o navegador mostra a lista do que está aberto).",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "melhoria",
        texto:
          "Enquanto você navega para capturar, o relato fica guardado. Ao voltar, a tela e a parte do sistema passam a ser as da captura, a menos que você as tenha mudado à mão. Fechar o painel no X também não apaga mais o que foi escrito — para desistir, use Cancelar.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "novidade",
        texto:
          "Junto dos botões há o passo a passo Como usar o print, e cada captura recebe o nome da tela de onde veio.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
    ],
  },
  {
    versao: "0.248.0",
    data: "2026-09-17",
    migracao: "0257",
    titulo: "Problemas: print da tela e anexos no relato",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A boia agora abre o relato num painel ao lado da tela em que você está, já com a tela e a parte do sistema preenchidas. Você não sai do que estava fazendo.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "novidade",
        texto:
          "Dá para mostrar o problema: o botão Capturar a tela tira uma foto da tela do sistema (o navegador pede permissão), e também dá para anexar imagem, PDF ou vídeo, colar um print com Ctrl+V ou arrastar o arquivo. Até 5 por envio, 10 MB cada.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "novidade",
        texto:
          "Complementos e respostas também aceitam anexos, que aparecem dentro da mensagem na conversa.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "aviso",
        texto:
          "O print mostra o que estava na tela, inclusive dado de paciente, e quem vê o relato vê os anexos. Confira a miniatura antes de enviar. Enviou por engano? O botão Remover apaga o arquivo e deixa só o registro de que ele foi removido.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "aviso",
        texto:
          "No celular não há Capturar a tela: tire o print pelo próprio aparelho e use Anexar arquivo.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
    ],
  },
  {
    versao: "0.247.0",
    data: "2026-09-16",
    migracao: "0256",
    titulo: "Problemas: a resposta vira conversa, e a lista mostra há quanto tempo cada relato espera",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Responder de novo um relato apagava a resposta anterior. Agora cada relato tem uma conversa: toda resposta fica guardada, uma embaixo da outra, com quem escreveu e quando. As mudanças de situação também aparecem nela.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "A tela de Problemas ganhou abas (Fila, Os meus, Respondidos, Encerrados, Todos) com a quantidade de cada uma, busca pelo código ou pelo texto e filtros por tipo, parte do sistema e unidade. As respostas que você recebeu ficam juntas na aba Respondidos.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "novidade",
        texto:
          "Cada relato mostra há quanto tempo está aberto, e a cor muda com a idade: amarelo a partir de 3 dias, vermelho depois de 7. Encerrado mostra quanto tempo levou.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Cada relato tem página própria (ex.: /problemas/OC-00012). Nela, quem relatou pode acrescentar informação enquanto está aberto, e reabrir pelo botão Não resolveu quando a solução não funcionou — contando o que falhou.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "melhoria",
        texto:
          "A etiqueta Resposta nova fica no relato até você abrir aquele relato, e uma segunda resposta volta a acender a boia. Antes, entrar na lista apagava o aviso de todos, e a segunda resposta nunca avisava.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "Ao relatar, escolha em que parte do sistema aconteceu. Quem chega pela tela de erro já encontra a parte sugerida.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
    ],
  },
  {
    versao: "0.246.0",
    data: "2026-09-15",
    migracao: null,
    titulo: "O relatório virou documento — e a planilha, planilha",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O botão PDF abre agora uma página de relatório, feita para o papel: marca no alto, unidade, período, quem gerou e quando, os números de destaque, a tabela com a linha de TOTAL e as notas de rodapé. Antes ele mandava imprimir a própria tela, e o papel saía com a barra do Financeiro dentro.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "A planilha passou a sair formatada: título, cabeçalho fixo ao rolar, filtro nas colunas, larguras certas e linha de total. Os valores vão como número, não como texto — dá para somar, ordenar e fazer conta em cima deles.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "Na planilha, a coluna Vencimento saía no formato do banco (2026-09-11) e ordenava como palavra. Agora é data de verdade, no formato brasileiro.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Recebíveis, Inadimplentes e Rede inteira agora ficam na mesma barra de abas. A tela da rede existia desde sempre, escondida no menu Rede — quem procurava o relatório da rede não a encontrava.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "O PDF sai pelo botão Salvar em PDF da própria página do relatório. Na caixa de impressão do navegador, marque Gráficos de fundo para o cabeçalho da tabela sair pintado.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.245.0",
    data: "2026-09-15",
    migracao: null,
    titulo: "Relatórios de inadimplentes e recebíveis, em PDF e planilha",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Recebíveis e Inadimplentes ganharam os botões PDF e Planilha. O relatório sai com os valores individuais, os totais e a situação frente ao limite de inadimplência que a rede definiu.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "As duas telas ganharam filtro por período de vencimento. Ao filtrar, a tela avisa que aquilo é um recorte — a taxa de inadimplência continua sendo a da unidade inteira, porque taxa de um pedaço de calendário não é taxa de ninguém.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Na Franqueadora, a aba Inadimplentes tem um seletor de unidade: dá para abrir a fila de cobrança de qualquer unidade sem trocar a unidade ativa. E Recebíveis da rede exporta o quadro de todas elas, com quem passou do próprio limite.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "O relatório diz 'dentro do limite', nunca 'saudável'. O limite é um número que a rede escolheu, não uma referência de mercado — e um relatório que se dá nota não serve para decidir nada.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "Um endereço com data inválida (um favorito antigo, um link colado pela metade) derrubava a tela de Recebíveis com erro. Agora um filtro que não dá para ler é tratado como filtro nenhum: a tela abre mostrando tudo.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.244.0",
    data: "2026-09-15",
    migracao: "0255",
    titulo: "Aba de Inadimplentes: com telefone e registro da cobrança",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O Financeiro ganhou a aba Inadimplentes, dentro de Recebíveis. Ela mostra UMA linha por pessoa — não uma por cobrança —, com o telefone do cadastro, o total devido e há quantos dias está o atraso mais antigo. Quem deve cinco parcelas aparece uma vez só, porque ninguém liga cinco vezes para a mesma pessoa.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "O telefone é clicável: um toque disca, e o ícone ao lado abre a conversa no WhatsApp. Quem está sem telefone no cadastro aparece em vermelho, dizendo isso — é o que impede a ligação de acontecer.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Dá para registrar o retorno de cada tentativa: não atendeu, falei com a pessoa, prometeu pagar, diz que já pagou, contesta, pediu para renegociar, número errado, sem condições agora. Quem escolhe 'prometeu pagar' informa a data — e quando o dia passa sem pagamento, a pessoa volta destacada na lista.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "O registro do contato não se edita nem se apaga. É a sequência de tentativas que prova que a unidade cobrou. Errou ao digitar? Registre de novo — a correção também fica no histórico.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "Na visão geral de Recebíveis, o quadro 'Vencido' dizia que o valor já vinha com multa e juros. Não vinha: aquele número é o principal, e é ele que a taxa de inadimplência compara com o total a receber. O texto foi corrigido, e o valor de cobrança — com multa e juros — está na aba Inadimplentes.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.243.3",
    data: "2026-09-10",
    migracao: null,
    titulo: "A logomarca não muda de tamanho ao trocar de ambiente",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O símbolo e a palavra 'Risarte' agora casam nos três ambientes. Antes, ao ir da Franqueadora para uma unidade, dava para ver a marca mudar de tamanho — a barra fica parada e só a logo troca, então o pulo aparecia.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "A causa está no próprio manual da marca: nas assinaturas de Franchising e Empresarial o símbolo é proporcionalmente maior que na de Odontologia. Os arquivos oficiais NÃO foram alterados — a barra lateral passou a usar uma versão de tela, com a proporção da assinatura de Odontologia.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.243.2",
    data: "2026-09-10",
    migracao: null,
    titulo: "A logomarca no alto do menu ficou do mesmo tamanho nos três ambientes",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na Franqueadora e no Risarte Empresarial a palavra 'Risarte' aparecia 31% menor que nas unidades. Os três desenhos não são a mesma arte em escalas diferentes — nos dois primeiros o símbolo é proporcionalmente maior, então a mesma altura desenhava a palavra menor. Agora as três leem no mesmo tamanho.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.243.1",
    data: "2026-09-10",
    migracao: null,
    titulo: "O teto da inadimplência agora tem onde ser configurado",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "As telas de Recebíveis já comparavam a inadimplência com um teto, mas o campo para definir esse teto não existia — o valor ficava preso no padrão. Agora ele está em Financeiro → Cadastros → Configuração, no mesmo bloco de multa, juros e carência.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "Na unidade, deixar o campo vazio quer dizer 'sigo o padrão da rede'. Preencher cria uma exceção só para ela. O padrão da rede não pode ficar vazio — é ele que as unidades seguem.",
        papeis: ["finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.243.0",
    data: "2026-09-10",
    migracao: "0254",
    titulo: "A Franqueadora vê os recebíveis da rede inteira",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Financeiro → Rede → Recebíveis da rede: quanto todas as unidades têm a receber, quanto já venceu e a inadimplência de cada uma, comparada com o limite dela. A lista vem ordenada por quem pede atenção primeiro.",
        papeis: ["finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "A ordem não é pela maior taxa: quem estourou o limite vem na frente e, entre essas, quem tem mais dinheiro vencido. Uma unidade com R$ 300 vencidos e 100% aparece pior que uma com R$ 80 mil e 12% — e é atrás dos R$ 80 mil que se vai primeiro.",
        papeis: ["finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "A inadimplência da rede é o vencido de todas dividido pelo que todas têm a receber, e não a média das taxas. Na média, uma unidade pequena com tudo vencido pesaria igual a uma grande em dia.",
        papeis: ["finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.242.0",
    data: "2026-09-10",
    migracao: "0253",
    titulo: "Recebíveis e inadimplência ganharam tela própria",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O Financeiro tinha Contas a pagar e não tinha o outro lado. Agora tem Recebíveis: quanto a unidade tem a receber, quanto já venceu (com multa e juros) e quanto foi recebido no mês.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "novidade",
        texto:
          "Duas escadas de prazo na mesma tela: o que está A VENCER por prazo (30, 60, 90 dias) — que é o que existe para antecipar — e o que está VENCIDO por tempo de atraso, que é o que existe para cobrar. Quanto mais velho o atraso, menor a chance de receber.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "novidade",
        texto:
          "A taxa de inadimplência virou indicador: vencido dividido pelo que há a receber, comparada com um limite que a REDE define em Financeiro → Configuração. O limite não é índice de mercado, e a tela diz isso — o que é saudável depende do ticket, do meio de pagamento e da praça de cada unidade.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "No Painel do Financeiro, o cartão de vencido passou a levar para a tela de Recebíveis (antes levava ao fluxo de caixa, que só mostrava o total), e aparece um cartão novo quando a inadimplência passa do limite.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.241.0",
    data: "2026-09-10",
    migracao: null,
    titulo: "O Financeiro abre num painel, não na configuração",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Entrar no Financeiro deixou de cair na tela de Configuração. Agora abre um Painel com os três números do mês da sua unidade — resultado (comparado com o mês anterior), receita líquida com a margem, e o saldo em caixa de hoje.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "novidade",
        texto:
          "O Painel traz \"O que precisa de você\": o dia em que o caixa fica negativo, o que está vencido a receber e a pagar, as contas aguardando autorização e os alertas em aberto. Cartão sem nada pendente não aparece.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "Na Franqueadora, o Painel abre com o resumo da rede: quantas unidades estão no vermelho e no amarelo, quais pedem atenção primeiro e por quê, e quanto das taxas está em aberto.",
        papeis: ["finance_franchisor"],
      },
      {
        tipo: "melhoria",
        texto:
          "A barra de abas do Financeiro tinha 18 entradas iguais. As telas de todo dia ficaram à mostra (Painel, DRE, Fluxo de caixa, Contas a pagar, Conciliação) e o resto entrou em três menus: Análise, Rede e Cadastros. Seção 2.3 do manual.",
        papeis: ["unit_manager", "franchisee", "finance_franchisor"],
      },
    ],
  },
  {
    versao: "0.240.0",
    data: "2026-09-10",
    migracao: null,
    titulo: "A tela de Início mostra o que espera por você",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A tela de Início ganhou o bloco \"O que espera por você\": cartões com um número, o que ele significa e o caminho para resolver — os agendamentos de hoje, quem já fez check-in e está esperando, os planos aguardando a sua aprovação, os casos com prazo estourado, as compras a aprovar, os itens abaixo do mínimo. Cada pessoa vê os cartões da SUA função.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "Cartão sem nada pendente não aparece, em vez de mostrar um \"0\". E quando não há nada esperando em nada, a tela diz isso com todas as letras.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "O alto da tela ganhou dois ou três atalhos do que você mais faz para começar o dia — a recepção tem \"Cadastrar cliente\" e \"Abrir a agenda\"; o dentista, \"Meu Dia\".",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "A lista das suas clínicas, funções e unidades sob responsabilidade saiu do Início e foi para o Perfil (clique no seu nome, no rodapé do menu). No Início ficou uma linha com a unidade e a sua função ali. Seção 2.2 do manual.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.239.2",
    data: "2026-09-10",
    migracao: null,
    titulo: "A barra lateral da Franqueadora ficou mais legível",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Na Franqueadora, o texto da barra lateral escureceu e ganhou peso: os nomes dos módulos, os rótulos das seções, o seu e-mail e a versão do sistema deixaram de ser cinza-claro sobre turquesa. O módulo em que você está agora é marcado por uma faixa na borda, e não mais só por uma diferença de tom.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.239.1",
    data: "2026-09-10",
    migracao: null,
    titulo: "O caminho da compra acompanha você dentro de cada etapa",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "A trilha das etapas (Pedir, Aprovar, Receber) passou a aparecer também DENTRO de cada etapa, com a atual marcada. Você sempre vê onde está, o que veio antes e o que vem depois — e volta clicando na etapa, sem precisar do botão do navegador.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "As telas de Aprovar e Receber ganharam o cabeçalho com a marca e o caminho de volta para Compras, como as demais.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.239.0",
    data: "2026-09-10",
    migracao: null,
    titulo: "Compras mostra o caminho de uma compra, com o que espera por você",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Os links soltos no alto da tela de Compras viraram as três etapas do caminho: Pedir, Aprovar e Receber, numeradas e com uma linha explicando cada uma. A etapa em que você está fica marcada.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Cada etapa mostra quantos itens esperam por você — quantas aprovações pendentes e quantas entregas em aberto. Etapa sem nada pendente não mostra número.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "O Painel de compras e a Mesa de negociação saíram da fila de etapas: nenhum dos dois é passo da compra. O painel é onde se mede depois; a mesa é uma sala da Franqueadora.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.8",
    data: "2026-09-10",
    migracao: null,
    titulo: "As telas da rede ficaram iguais entre si",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Taxas da rede, Compras, Rodadas de compra, Painel de compras e Relatórios ganharam o mesmo cabeçalho com a marca do Consolidado. Antes cada uma abria de um jeito.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "As explicações que ficavam num parágrafo cinza embaixo do título viraram um painel próprio, com o que importa em destaque. São as regras de cada módulo — quem as perde, erra.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.7",
    data: "2026-09-10",
    migracao: null,
    titulo: "A tela do Consolidado ficou mais fácil de ler",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "O Consolidado ganhou o cabeçalho com a marca, e a explicação de “Resultado do Grupo” e “Faturamento da Rede” saiu de um parágrafo corrido para duas colunas — com o aviso de que os dois não se somam em destaque.",
        papeis: "todos",
        manual: "Financeiro",
      },
      {
        tipo: "correcao",
        texto:
          "Na tabela de contas do Consolidado, o nome da conta era empurrado para fora do cartão em telas estreitas. Agora a tabela rola dentro do próprio cartão, sem desalinhar as colunas de valores.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.6",
    data: "2026-09-10",
    migracao: null,
    titulo: "Relatórios do Empresarial com a logomarca, e dois botões que sumiam",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Os arquivos gerados no Risarte Empresarial (ficha, relatório e extrato) saíam desalinhados e cortavam parte do conteúdo a partir da segunda página. Corrigido: agora o documento ocupa a folha inteira e quebra as páginas corretamente.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "Esses mesmos arquivos passaram a levar a logomarca do Risarte Empresarial no topo, no lugar da linha de texto que havia antes.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "Os botões “Nova empresa” e “Editar” ficavam quase da mesma cor do cabeçalho e não davam para ler. Corrigidos.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.5",
    data: "2026-09-10",
    migracao: null,
    titulo: "As telas de dentro do Empresarial ficaram iguais entre si",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Funil, Painel, Configurações e a ficha da empresa ganharam o mesmo cabeçalho com a marca da tela principal. Antes cada uma tinha um desenho um pouco diferente, e a diferença aparecia justamente ao trocar de tela.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "Na ficha da empresa, a situação (Ativa, Suspensa, Encerrada) passou a aparecer com um ponto colorido ao lado do nome. A cor continua dizendo o estado, e o texto ficou legível sobre o cabeçalho.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.4",
    data: "2026-09-10",
    migracao: null,
    titulo: "O símbolo voltou na barra encolhida, e o Empresarial ganhou cabeçalho",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Ao encolher o menu lateral no Risarte Empresarial, o símbolo da Risarte no topo sumia — ele ficava da mesma cor do fundo. Corrigido.",
        papeis: "todos",
      },
      {
        tipo: "melhoria",
        texto:
          "A tela do Risarte Empresarial ganhou o mesmo cabeçalho com a marca que o Programa de Prevenção e o Comercial já têm. Era o único módulo com só um título solto, e a diferença aparecia justamente ao trocar de tela.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.3",
    data: "2026-09-10",
    migracao: null,
    titulo: "Correção: o botão “Painel” sumia no Programa de Prevenção",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na Franqueadora, o botão “Painel” do Programa de Prevenção ficava da mesma cor do próprio fundo e desaparecia, nas duas luzes. Corrigido.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.2",
    data: "2026-09-10",
    migracao: null,
    titulo: "Correção: o resto dos textos e ícones claros demais",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Números, códigos e ícones em destaque ficavam apagados demais para ler — e, no Empresarial e no menu lateral, alguns ficavam da mesma cor do fundo, sumindo por completo. Foram corrigidos os 84 pontos do sistema, nos três ambientes e nas duas luzes.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.1",
    data: "2026-09-09",
    migracao: null,
    titulo: "Correção: selos e ícones claros demais para ler",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Depois da mudança visual, os selos e ícones coloridos (como o “Riso+ Social” no Programa de Prevenção) ficaram com a letra quase da mesma cor do fundo. Foi corrigido em todas as telas, nos três ambientes e nas duas luzes.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.238.0",
    data: "2026-09-09",
    migracao: null,
    titulo: "A identidade visual nova da Risarte entrou no sistema",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O sistema passou a usar a marca nova: a logomarca, as cores e a tipografia do manual da Risarte. A assinatura no alto do menu muda conforme onde você está — Odontologia numa unidade, Franchising na Franqueadora, Empresarial no módulo de empresas.",
        papeis: "todos",
        manual: "2.1. A cor da tela diz onde você está",
      },
      {
        tipo: "novidade",
        texto:
          "Cada ambiente ganhou a sua cor: azul-marinho nas unidades, turquesa na Franqueadora e bordô no Empresarial. É para você saber onde está sem precisar ler nada.",
        papeis: "todos",
        manual: "2.1. A cor da tela diz onde você está",
      },
      {
        tipo: "novidade",
        texto:
          "Entrou o botão de lua/sol na barra de cima: dá para usar o sistema no modo claro ou escuro. A escolha fica guardada no seu computador.",
        papeis: "todos",
        manual: "2. Início rápido",
      },
      {
        tipo: "aviso",
        texto:
          "As cores das sete fases da Jornada NÃO mudaram — continuam exatamente as mesmas. Só o texto sobre elas clareia no modo escuro, para continuar legível.",
        papeis: "todos",
        manual: "2.1. A cor da tela diz onde você está",
      },
    ],
  },
  {
    versao: "0.237.0",
    data: "2026-09-08",
    migracao: "0252",
    titulo: "A boia passou a avisar quando há algo esperando",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O ícone da boia, na barra de cima, ganhou um número. Se você relatou um problema e foi respondido, ele avisa — e some quando você abre a tela de Problemas para ler.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "novidade",
        texto:
          "Para o Admin Master o mesmo número mostra a fila dele: quantos relatos ainda estão abertos ou em análise, de todas as unidades. Some conforme ele responde.",
        papeis: "todos",
        manual: "2. Início rápido",
      },
    ],
  },
  {
    versao: "0.236.0",
    data: "2026-09-08",
    migracao: null,
    titulo: "Alertas e Problemas agora são duas telas separadas",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Os dois desenhos da barra de cima abriam a mesma tela e só mudavam a aba: quem clicava no triângulo (Alertas) encontrava “Relatar um problema” do lado. Agora o triângulo abre só os alertas e a boia abre só os problemas — cada desenho leva ao seu assunto.",
        papeis: "todos",
        manual: "15. Novidades, problemas e alertas",
      },
      {
        tipo: "melhoria",
        texto:
          "O relógio do sistema (que compara a hora do seu computador com a do servidor) passou a ficar na tela de Alertas. Hora fora do lugar é o sistema avisando, não alguém relatando defeito.",
        papeis: "todos",
        manual: "15.4. Relógio",
      },
    ],
  },
  {
    versao: "0.235.1",
    data: "2026-09-08",
    migracao: null,
    titulo: "Correção: o sistema não abria depois da barra de cima",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Logo depois da entrega da barra de cima, qualquer tela do sistema respondia “ocorreu um erro no servidor” e nada abria. Era um defeito nos ícones da barra nova, e foi corrigido. Nenhum dado foi afetado.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.235.0",
    data: "2026-09-08",
    migracao: null,
    titulo: "Barra de cima: o que se usa em qualquer tela saiu do menu lateral",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "A busca de paciente, o Chat, as Notificações, o Manual, o relato de problema e os Alertas passaram para uma barra no alto da tela — junto com a data e a hora. O menu lateral ficou só com a navegação entre módulos.",
        papeis: "todos",
        manual: "2. Início rápido",
      },
      {
        tipo: "novidade",
        texto:
          "As novidades do sistema (esta lista) passaram a aparecer na tela de Início. Antes ficavam escondidas numa aba, e novidade que precisa de dois cliques ninguém lê.",
        papeis: "todos",
        manual: "15.1. Novidades",
      },
    ],
  },
  {
    versao: "0.234.0",
    data: "2026-09-08",
    migracao: null,
    titulo: "O sistema ficou mais rápido em todas as telas",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Cada clique perdia cerca de um segundo antes de a tela começar a aparecer, porque o sistema perguntava duas vezes pela rede quem era você. Agora essa conferência é feita no próprio servidor.",
        papeis: "todos",
      },
      {
        tipo: "aviso",
        texto:
          "Usuário desativado passa a ser barrado pelo sistema, e não só pelo login: ao abrir qualquer tela, ele vê um aviso e é convidado a sair. Antes o campo “ativo” era consultado e nunca verificado.",
        papeis: "todos",
        manual: "11.1. Regras do sistema",
      },
    ],
  },
  {
    versao: "0.233.0",
    data: "2026-09-08",
    migracao: "0251",
    titulo: "Procurar um paciente de qualquer tela, sem abrir Prontuários",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "No alto da barra lateral há agora “Procurar paciente”. Abre um campo, você digita, escolhe com as setas e abre o prontuário com Enter — de qualquer tela do sistema. O atalho é Ctrl + K.",
        papeis: "todos",
        manual: "2. Início rápido",
      },
      {
        tipo: "melhoria",
        texto:
          "A busca acha por nome, pelo código do paciente (ex.: CAM-00001) e pelo CPF — inclusive digitando só os números, sem pontos nem traço.",
        papeis: "todos",
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "A lista da tela Prontuários passou a procurar do mesmo jeito. Antes ela só encontrava por nome: quem tinha o CPF ou o código na mão não achava nada ali.",
        papeis: "todos",
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.232.0",
    data: "2026-09-08",
    migracao: "0250",
    titulo: "O cliente que volta ao Comercial reaparece em “A apresentar”",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Quem tinha sido dado por perdido e voltava para a Conversão Comercial continuava marcado como perdido — ficava na fase certa e invisível no quadro. Agora o cartão reabre sozinho ao entrar na fase.",
        papeis: "todos",
        manual: "8. Fluxo 4 — o cliente que volta depois de perdido",
      },
      {
        tipo: "melhoria",
        texto:
          "Quem volta começa uma rodada nova: o cartão não abre mais dizendo “4ª tentativa” para um cliente com quem ninguém falou ainda desta vez. As tentativas antigas continuam no Histórico do funil.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
    ],
  },
  {
    versao: "0.231.0",
    data: "2026-09-08",
    migracao: "0249",
    titulo: "Cliente perdido no Comercial deixa de ficar preso na Fase 4",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Marcar um cliente como perdido ou cancelado no Comercial agora o move para o Acompanhamento (Fase 7) e o marca como inativo. O motivo, a data e quem marcou continuam no Histórico do Comercial.",
        papeis: "todos",
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "correcao",
        texto:
          "A recepção não conseguia agendar uma reavaliação para quem tinha sido dado por perdido — só apresentação comercial ou urgência. Agora consegue, e o cliente volta a ser ativo assim que o horário é marcado.",
        papeis: ["receptionist", "sdr"],
        manual: "8. Fluxo 4 — o cliente que volta depois de perdido",
      },
      {
        tipo: "melhoria",
        texto:
          "Quem já estava em tratamento não volta para trás quando o cartão comercial é encerrado — o clínico já aconteceu.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.230.0",
    data: "2026-09-07",
    migracao: null,
    titulo: "O problema relatado vira pedido de correção em dois cliques",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Em Sistema → Problemas, o Admin Master ganhou o botão “Preparar para correção”: ele transforma o relato — com tela, versão, unidade, função e navegador — num texto pronto para pedir o conserto.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "novidade",
        texto:
          "O mesmo botão serve para o caminho oposto: quando não é defeito, gera o pedido de uma resposta em linguagem simples para quem relatou.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
      {
        tipo: "aviso",
        texto:
          "O texto aparece para revisão antes de ser copiado — é onde se troca o nome de um paciente por “o paciente”. O nome de quem relatou nunca entra.",
        papeis: "todos",
        manual: "11.1. Regras do sistema",
      },
    ],
  },
  {
    versao: "0.229.0",
    data: "2026-09-07",
    migracao: "0248",
    titulo: "As tentativas de realizar a apresentação passam a ter registro",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Na coluna “A apresentar”, o cartão mostra quando é a apresentação e com quem — e avisa em vermelho quando NÃO há nenhuma marcada, que é o caso que trava o funil.",
        papeis: ["commercial_consultant", "commercial_assistant", "unit_manager", "franchisee"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "Botão “Registrar acontecimento”: cliente não compareceu, pediu para remarcar, falei com ele. Fica no histórico do funil com data, hora e autor — e o cartão passa a contar “3ª tentativa · 2 não comparecimentos”.",
        papeis: ["commercial_consultant", "commercial_assistant"],
        manual: "6.5. Consultor Comercial",
      },
      {
        tipo: "novidade",
        texto:
          "Botão “Pedir agendamento”: o Consultor pede uma nova data e o aviso chega à Recepção da unidade do cliente, com o motivo. Um pedido por dia por cliente.",
        papeis: ["commercial_consultant", "commercial_assistant", "receptionist"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "melhoria",
        texto:
          "Quando a Recepção marca ou remarca a apresentação, o cartão do Comercial mostra sozinho e o histórico registra a nova data. Ninguém precisa avisar ninguém.",
        papeis: ["commercial_consultant", "commercial_assistant", "receptionist"],
      },
      {
        tipo: "aviso",
        texto:
          "Acontecimento registrado não se apaga. Para corrigir, registre outro — o histórico é a memória do caso.",
        papeis: ["commercial_consultant", "commercial_assistant"],
      },
    ],
  },
  {
    versao: "0.228.0",
    data: "2026-09-05",
    migracao: null,
    titulo: "Todos os horários do sistema agora batem com o relógio de Brasília",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A Auditoria mostrava 3 horas a mais (15:07 quando eram 12:07). O mesmo acontecia em toda data e hora escrita pelo sistema — o texto era montado no relógio do servidor, que fica 3 horas à frente.",
        papeis: "todos",
        manual: "15.4. Relógio",
      },
      {
        tipo: "correcao",
        texto:
          "Filtros de “hoje”, “esta semana” e “este mês” começavam às 21h do dia anterior. Painel do Dentista, Atendimento, Auditoria, Relatórios, Centro de Planejamento e Comercial pegavam um pedaço do dia errado.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "Na agenda, um atendimento marcado depois das 21h não aparecia no dia dele — a janela do dia terminava três horas cedo.",
        papeis: "todos",
        manual: "6.1. Recepcionista",
      },
    ],
  },
  {
    versao: "0.227.0",
    data: "2026-09-05",
    migracao: null,
    titulo: "O relógio da agenda estava 3 horas adiantado",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "A agenda recusava marcar ou remarcar para as próximas 3 horas dizendo que o horário “já passou” — e não tinha passado. O horário digitado era entendido no fuso do servidor, que fica 3 horas à frente do Brasil.",
        papeis: "todos",
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "Pelo mesmo motivo, os horários livres das próximas 3 horas sumiam da lista de opções, e quem abrisse a agenda depois das 21h caía no dia seguinte.",
        papeis: "todos",
      },
      {
        tipo: "novidade",
        texto:
          "A barra lateral passou a mostrar a data e a hora, sempre no horário de Brasília — que é o que o sistema usa para tudo.",
        papeis: "todos",
        manual: "2. Início rápido",
      },
      {
        tipo: "novidade",
        texto:
          "Em Sistema há agora um painel de relógio que avisa se a hora do SEU computador está errada — computador com relógio torto faz horários parecerem passados sem que o sistema tenha culpa.",
        papeis: "todos",
        manual: "15.4. Relógio",
      },
      {
        tipo: "aviso",
        texto:
          "Agendamentos criados antes desta correção podem estar gravados 3 horas antes do combinado. Confira a agenda dos próximos dias antes de confiar nela.",
        papeis: "todos",
        manual: "9. Erros, falhas e mau funcionamento",
      },
    ],
  },
  {
    versao: "0.226.0",
    data: "2026-09-04",
    migracao: "0247",
    titulo: "O manual dentro do sistema, e um lugar para relatar problema",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "O manual de treinamento passou a viver dentro do sistema, no menu Manual. É sempre a versão do dia — ninguém mais precisa procurar o arquivo que recebeu por mensagem.",
        papeis: "todos",
        manual: "2. Início rápido",
      },
      {
        tipo: "novidade",
        texto:
          "Nova tela Sistema, com três abas: Novidades (esta lista), Problemas (para relatar e acompanhar) e Alertas (o que o sistema está avisando).",
        papeis: "todos",
        manual: "15. Novidades, problemas e alertas",
      },
      {
        tipo: "novidade",
        texto:
          "Para relatar um problema não é mais preciso copiar formulário nenhum: o sistema já preenche quem é você, sua função, a unidade, a tela e a versão. Você escreve só o que aconteceu.",
        papeis: "todos",
        manual: "9.4. Como relatar um problema",
      },
      {
        tipo: "melhoria",
        texto:
          "Quando algo quebra de verdade, no lugar da tela cinza de erro aparece uma explicação em português, com o código do erro e um botão que já abre o relato preenchido.",
        papeis: "todos",
        manual: "9.1. Como reconhecer",
      },
      {
        tipo: "aviso",
        texto:
          "Você enxerga os problemas relatados na SUA unidade — assim ninguém abre cinco vezes o mesmo, e quem chegar depois já lê a resposta.",
        papeis: "todos",
        manual: "15.2. Problemas",
      },
    ],
  },
  {
    versao: "0.225.0",
    data: "2026-09-01",
    migracao: "0246",
    titulo: "Permissões viraram tela, sem depender de alteração no código",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          "Administração → Permissões: o Admin Master liga e desliga o que cada função enxerga, sem esperar uma nova versão do sistema.",
        papeis: "todos",
        manual: "13b. Para o Admin Master: alterar permissões",
      },
      {
        tipo: "correcao",
        texto:
          "Centro de Planejamento e Procedimentos nunca apareceram para todas as funções — só para o Dentista Planner. O manual dizia o contrário e foi corrigido.",
        papeis: "todos",
        manual: "4.2. As duas camadas de proteção",
      },
    ],
  },
  {
    versao: "0.224.0",
    data: "2026-08-31",
    migracao: null,
    titulo: "A tela de login parou de culpar a senha por qualquer falha",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          'Antes, qualquer falha ao entrar dizia "E-mail ou senha incorretos" — inclusive quando o problema era a internet ou tentativas demais. Agora cada caso tem a sua mensagem.',
        papeis: "todos",
        manual: "9.5. Categorias",
      },
    ],
  },
  {
    versao: "0.223.0",
    data: "2026-08-31",
    migracao: null,
    titulo: "O ambiente de treino ficou impossível de confundir",
    mudancas: [
      {
        tipo: "novidade",
        texto:
          'O ambiente de treino ganhou faixa amarela em toda tela e "TREINO" no título da aba. Se você não vê a faixa, está no sistema de verdade — o que fizer ali vale.',
        papeis: "todos",
        manual: "2. Início rápido",
      },
    ],
  },
  {
    versao: "0.222.0",
    data: "2026-08-28",
    migracao: null,
    titulo: "Correções encontradas nos testes de ponta a ponta",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Fechar dois avisos empilhados pelo teclado deixava a tela inteira invisível para leitor de tela. Corrigido.",
        papeis: "todos",
      },
      {
        tipo: "correcao",
        texto:
          "A tela de Atendimento enchia o console de erro por causa do cronômetro. Sem efeito para quem usa, mas escondia erro de verdade.",
        papeis: "todos",
      },
    ],
  },
  {
    versao: "0.221.0",
    data: "2026-08-26",
    migracao: "0245",
    titulo: "O código do documento nunca mais é cortado",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Códigos como PT-00001 e VD-00042 podiam ser truncados em telas com pouco espaço. É por eles que se liga o clínico ao financeiro — agora aparecem inteiros.",
        papeis: "todos",
        manual: "12. Glossário",
      },
    ],
  },
  {
    versao: "0.220.0",
    data: "2026-08-25",
    migracao: "0244",
    titulo: "CPF repetido e clique duplo",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "O mesmo CPF digitado com e sem pontuação criava dois pacientes. Agora o sistema compara só os números e reconhece quem já existe.",
        papeis: ["receptionist", "sdr"],
        manual: "6.1. Recepcionista",
      },
      {
        tipo: "correcao",
        texto:
          "Clicar duas vezes seguidas no botão de salvar o plano criava dois registros. Corrigido.",
        papeis: ["planner_dentist"],
      },
    ],
  },
];

/** A versão mais recente do registro. */
export function versaoMaisRecente(): Versao {
  return CHANGELOG[0];
}

/**
 * As entradas que interessam a quem tem estes papéis.
 *
 * Admin Master vê tudo — ele responde pelo sistema inteiro, e filtrar esconderia
 * dele justamente o que a equipe vai perguntar.
 */
export function novidadesPara(
  papeis: UserRole[],
  isAdminMaster: boolean
): Versao[] {
  if (isAdminMaster) return CHANGELOG;
  return CHANGELOG.map((v) => ({
    ...v,
    mudancas: v.mudancas.filter(
      (m) => m.papeis === "todos" || m.papeis.some((p) => papeis.includes(p))
    ),
  })).filter((v) => v.mudancas.length > 0);
}

// -----------------------------------------------------------------------------
// A TELA DE NOVIDADES (19/09/2026) — busca, filtros e páginas.
//
// O Início mostrava as 57 entregas inteiras, uma embaixo da outra: "uma lista
// muito extensa", nas palavras do dono. Lá ficaram as ÚLTIMAS; a lista completa
// ganhou tela própria, com as réguas abaixo — puras, para terem teste.
// -----------------------------------------------------------------------------

export const NOVIDADES_NO_INICIO = 3;
export const NOVIDADES_POR_PAGINA = 10;

export type FiltroDeNovidades = {
  /** Texto livre: procura no título da entrega e no texto de cada mudança. */
  busca?: string;
  /** Um dos tipos, ou nada para todos. */
  tipo?: TipoDeMudanca | "";
  /** Ano (aaaa), ou nada para todos. */
  ano?: string;
};

/** Os anos que existem na lista, do mais novo para o mais velho. */
export function anosDasNovidades(versoes: Versao[]): string[] {
  return [...new Set(versoes.map((v) => v.data.slice(0, 4)))].sort().reverse();
}

function contem(texto: string, busca: string): boolean {
  // Sem acento e sem caixa: quem procura "correcao" acha "correção".
  const limpa = (s: string) =>
    s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return limpa(texto).includes(limpa(busca));
}

/**
 * Aplica os filtros. A busca e o tipo valem por MUDANÇA (a entrega fica com as
 * linhas que casam, e some quando não sobra nenhuma) — senão procurar "estoque"
 * devolveria a entrega inteira, com dez linhas que não têm nada a ver.
 */
export function filtrarNovidades(
  versoes: Versao[],
  filtro: FiltroDeNovidades
): Versao[] {
  const busca = (filtro.busca ?? "").trim();
  const tipo = filtro.tipo ?? "";
  const ano = (filtro.ano ?? "").trim();

  return versoes
    .filter((v) => !ano || v.data.startsWith(ano))
    .map((v) => ({
      ...v,
      mudancas: v.mudancas.filter(
        (m) =>
          (!tipo || m.tipo === tipo) &&
          (!busca || contem(m.texto, busca) || contem(v.titulo, busca))
      ),
    }))
    .filter((v) => v.mudancas.length > 0);
}

export type Pagina = {
  versoes: Versao[];
  pagina: number;
  totalDePaginas: number;
  total: number;
};

/**
 * Uma página da lista. Página fora do intervalo volta para a primeira (ou para
 * a última): endereço digitado errado não pode devolver tela vazia — foi a
 * lição das réguas que respondiam "não existe" quando não conseguiam medir.
 */
export function paginarNovidades(
  versoes: Versao[],
  pagina: number,
  porPagina = NOVIDADES_POR_PAGINA
): Pagina {
  const total = versoes.length;
  const totalDePaginas = Math.max(1, Math.ceil(total / porPagina));
  const atual = Math.min(Math.max(1, Math.trunc(pagina) || 1), totalDePaginas);
  const inicio = (atual - 1) * porPagina;
  return {
    versoes: versoes.slice(inicio, inicio + porPagina),
    pagina: atual,
    totalDePaginas,
    total,
  };
}
