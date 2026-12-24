/**
 * O VÍNCULO DO DEPENDENTE SEGUE O CPF (1054, AP248).
 *
 * Quem decide é o BANCO (gatilho `dependents_follow_cpf`): ao mudar o CPF de
 * um dependente já ligado a um prontuário, o vínculo passa para o prontuário
 * que tem o CPF novo; se ninguém tem, e o prontuário ligado carrega o mesmo
 * CPF antigo, o CPF do prontuário é corrigido junto.
 *
 * Aqui mora só o AVISO da tela: o que dizer a quem salvou, comparando o
 * vínculo de antes com o de depois. Antes da 1054 num banco, nada muda e o
 * aviso não aparece.
 */
export type VinculoDoDependente = {
  clientId: string | null;
  /** Código do prontuário ligado (ex.: CBE-00023). */
  clientCode: string | null;
  /** CPF do prontuário ligado, só dígitos. */
  clientCpfDigits: string | null;
};

export function avisoDoVinculo(
  antes: VinculoDoDependente,
  depois: VinculoDoDependente
): string | null {
  if (!antes.clientId || !depois.clientId) return null;
  if (antes.clientId !== depois.clientId) {
    const novo = depois.clientCode ? `o prontuário ${depois.clientCode}` : "o prontuário que já tinha este CPF";
    const antigo = antes.clientCode ? ` O prontuário ${antes.clientCode} ficou sem vínculo com o programa.` : "";
    return `O vínculo com o programa passou para ${novo}.${antigo}`;
  }
  if (
    antes.clientCpfDigits &&
    depois.clientCpfDigits &&
    antes.clientCpfDigits !== depois.clientCpfDigits
  ) {
    return `O CPF do prontuário${depois.clientCode ? ` ${depois.clientCode}` : ""} foi corrigido junto.`;
  }
  return null;
}
