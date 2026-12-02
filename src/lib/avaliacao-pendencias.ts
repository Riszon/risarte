/**
 * O QUE FALTA NA AVALIAÇÃO — a régua da barra de conclusão do cockpit do
 * Coordenador (02/12/2026).
 *
 * Antes o Coordenador só descobria que a anamnese travava o envio ao chegar
 * no último passo do roteiro. A barra de baixo passa a dizer, o tempo todo, o
 * que já foi feito e o que falta — e é esta conta que decide em que área a
 * tela abre.
 *
 * ⚠️ SÓ A ANAMNESE TRAVA O ENVIO (a trava de verdade mora no servidor e não
 * mudou). O resto é lembrete: nada aqui inventa uma regra nova.
 */

export type AreaDaAvaliacao = "anamnese" | "exame" | "arquivos" | "plano";

export const AREAS_DA_AVALIACAO: { id: AreaDaAvaliacao; rotulo: string }[] = [
  { id: "anamnese", rotulo: "Anamnese" },
  { id: "exame", rotulo: "Exame clínico" },
  { id: "arquivos", rotulo: "Fotos e exames" },
  { id: "plano", rotulo: "Plano" },
];

/** feito = pronto · trava = impede o envio · lembrete = falta, mas não impede. */
export type SituacaoDaPendencia = "feito" | "trava" | "lembrete";

export type Pendencia = {
  chave: "consentimento" | "anamnese" | "odontograma" | "arquivos" | "ortodontia" | "ppr" | "qualidade";
  rotulo: string;
  situacao: SituacaoDaPendencia;
  area: AreaDaAvaliacao;
  /** O id do bloco, dentro da área, para onde o clique leva. */
  ancora?: string;
};

export type EstadoDaAvaliacao = {
  temConsentimento: boolean;
  /** Nenhuma anamnese preenchida. */
  anamneseFalta: boolean;
  /** A última tem mais de 12 meses. */
  anamneseVencida: boolean;
  /** Fase 6: a anamnese vencida também trava o envio. */
  ehReavaliacao: boolean;
  /** Sugestões do Coordenador no odontograma, na rodada aberta. `null` = não se aplica aqui. */
  marcasNoOdontograma: number | null;
  /** Fotos, radiografias, exames e links guardados. */
  arquivos: number;
  /** `null` = não dá para indicar aqui (fora da avaliação/reavaliação, ou rodada finalizada). */
  ortodontiaIndicada: boolean | null;
  /** `null` = não dá para sugerir aqui (fora do fluxo, rodada finalizada ou já participa). */
  pprSugerido: boolean | null;
  /** Procedimentos do controle de qualidade ainda sem resposta. `null` = não há controle a fazer. */
  qualidadeSemResposta: number | null;
};

export function pendenciasDaAvaliacao(e: EstadoDaAvaliacao): Pendencia[] {
  const lista: Pendencia[] = [];

  lista.push({
    chave: "consentimento",
    rotulo: e.temConsentimento ? "Consentimento" : "Consentimento: registrar",
    situacao: e.temConsentimento ? "feito" : "lembrete",
    area: "anamnese",
  });

  const anamneseTrava = e.anamneseFalta || (e.ehReavaliacao && e.anamneseVencida);
  lista.push({
    chave: "anamnese",
    rotulo: e.anamneseFalta
      ? "Anamnese: preencher"
      : e.anamneseVencida
        ? "Anamnese: mais de 12 meses"
        : "Anamnese",
    situacao: anamneseTrava ? "trava" : e.anamneseVencida ? "lembrete" : "feito",
    area: "anamnese",
  });

  if (e.qualidadeSemResposta !== null) {
    lista.push({
      chave: "qualidade",
      rotulo:
        e.qualidadeSemResposta > 0
          ? `Controle de qualidade: ${e.qualidadeSemResposta} sem resposta`
          : "Controle de qualidade",
      situacao: e.qualidadeSemResposta > 0 ? "lembrete" : "feito",
      area: "exame",
    });
  }

  if (e.marcasNoOdontograma !== null) {
    lista.push({
      chave: "odontograma",
      rotulo:
        e.marcasNoOdontograma > 0
          ? `Odontograma: ${e.marcasNoOdontograma} ${e.marcasNoOdontograma === 1 ? "marca" : "marcas"}`
          : "Odontograma: nada marcado",
      situacao: e.marcasNoOdontograma > 0 ? "feito" : "lembrete",
      area: "exame",
      ancora: "odontograma",
    });
  }

  if (e.ortodontiaIndicada !== null) {
    lista.push({
      chave: "ortodontia",
      rotulo: e.ortodontiaIndicada ? "Ortodontia indicada" : "Ortodontia: não indicada",
      // "Não indicar" é uma resposta válida: nunca vira pendência.
      situacao: "feito",
      area: "exame",
      ancora: "indicar-ortodontia",
    });
  }

  if (e.pprSugerido !== null) {
    lista.push({
      chave: "ppr",
      rotulo: e.pprSugerido ? "PPR+ sugerido" : "PPR+: não sugerido",
      // Como a ortodontia: "não sugerir" é uma resposta válida.
      situacao: "feito",
      area: "exame",
      ancora: "sugerir-ppr",
    });
  }

  lista.push({
    chave: "arquivos",
    rotulo:
      e.arquivos > 0
        ? `Fotos e exames: ${e.arquivos}`
        : "Fotos e exames: nenhum",
    situacao: e.arquivos > 0 ? "feito" : "lembrete",
    area: "arquivos",
  });

  return lista;
}

/**
 * A área em que a tela abre: a anamnese enquanto ela (ou o consentimento)
 * faltar; depois, o exame — que é onde o Coordenador passa a consulta. (Fora
 * da avaliação e da reavaliação, quem chama decide: com plano para olhar, a
 * tela abre no plano.)
 */
export function areaInicial(e: EstadoDaAvaliacao): AreaDaAvaliacao {
  if (!e.temConsentimento) return "anamnese";
  if (e.anamneseFalta || (e.ehReavaliacao && e.anamneseVencida)) return "anamnese";
  return "exame";
}

/** Aceita o `?area=` do endereço; valor desconhecido não escolhe nada. */
export function lerArea(valor: string | string[] | undefined): AreaDaAvaliacao | null {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return AREAS_DA_AVALIACAO.some((a) => a.id === v) ? (v as AreaDaAvaliacao) : null;
}
