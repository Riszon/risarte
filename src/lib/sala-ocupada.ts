/**
 * A SALA ESTÁ OCUPADA NESTE HORÁRIO? — a régua da tela, igual à do banco.
 *
 * AP234 (relato OC-00058, 18/12/2026): a tela comparava os horários como
 * TEXTO. O banco devolve `2026-12-18T14:30:00+00:00` e a tela monta
 * `2026-12-18T14:30:00.000Z`; como "+" vem antes de "." na tabela de
 * caracteres, a avaliação que TERMINAVA exatamente quando a próxima COMEÇAVA
 * na mesma sala era recusada como "sala ocupada", com a sala livre.
 *
 * A régua do banco (`check_appointment_conflict`, 0424) compara instantes e
 * não conta o ENCAIXE (urgência, emergência ou `is_fit_in`) como ocupante. A
 * tela segue a mesma: quando as duas divergem, uma recusa o que a outra
 * aceitaria.
 */

export type AgendamentoNaSala = {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  type?: string | null;
  is_fit_in?: boolean | null;
};

/** O instante de um horário gravado ou montado (texto ISO, com fuso). */
function instante(texto: string): number {
  const t = Date.parse(texto);
  if (Number.isNaN(t)) throw new Error(`horário ilegível: ${texto}`);
  return t;
}

/** O agendamento ocupa a sala no intervalo [inicio, fim)? */
export function ocupaASala(
  a: AgendamentoNaSala,
  janela: { inicio: string; fim: string; ignorar?: string | null }
): boolean {
  if (janela.ignorar && a.id === janela.ignorar) return false;
  if (a.status === "cancelled" || a.status === "no_show") return false;
  if (a.type === "urgency" || a.type === "emergency" || a.is_fit_in) return false;
  return instante(a.starts_at) < instante(janela.fim) && instante(a.ends_at) > instante(janela.inicio);
}
