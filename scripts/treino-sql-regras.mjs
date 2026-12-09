// REGRAS PURAS do `npm run treino:sql` — separadas do comando para o teste
// poder importá-las sem disparar nenhuma chamada (src/lib/__tests__/
// acesso-sql-do-treino.test.ts).
import { basename } from "node:path";

export const PRODUCAO_REF = "hvhbijctanrrkxhemlza";
export const PASTA = "supabase/migrations";

/** A trava 1: nada aqui fala com a produção. */
export function recusaProducao(url) {
  return String(url ?? "").includes(PRODUCAO_REF);
}

/** Acha a migração pelo número ("0444") ou pelo nome do arquivo. */
export function acharMigracao(ref, arquivos) {
  const nome = basename(ref);
  const exato = arquivos.filter((f) => f === nome);
  if (exato.length === 1) return { arquivo: exato[0] };
  const porNumero = arquivos.filter((f) => f.startsWith(`${ref}_`));
  if (porNumero.length === 1) return { arquivo: porNumero[0] };
  if (porNumero.length > 1) return { erro: `"${ref}" casa com ${porNumero.length} arquivos: ${porNumero.join(", ")}. Diga o nome inteiro.` };
  return { erro: `nenhuma migração "${ref}" em ${PASTA}` };
}

/**
 * A conferência que a migração traz no fim ("-- Conferência … select …;").
 * Só devolve quando tem certeza: um único comando, começando por select.
 * Na dúvida devolve null — e quem chama avisa que NÃO conferiu.
 */
export function conferenciaDoArquivo(sql) {
  const marcas = [...sql.matchAll(/^--\s*Confer[êe]ncia[^\n]*\n/gim)];
  if (marcas.length === 0) return null;
  const ultima = marcas[marcas.length - 1];
  const resto = sql
    .slice(ultima.index + ultima[0].length)
    .replace(/^\s*--[^\n]*\n/gm, "")
    .trim();
  if (!/^select\b/i.test(resto)) return null;
  const semFim = resto.replace(/;\s*$/, "");
  if (semFim.includes(";")) return null;
  return semFim;
}

/** O que a porta não roda — avisa antes de gastar a chamada. */
export function avisosDoArquivo(sql) {
  const limpo = sql.replace(/--[^\n]*/g, "");
  const avisos = [];
  if (/^\s*(begin|commit|rollback)\s*;/im.test(limpo)) avisos.push("tem begin/commit/rollback soltos: a porta recusa (cada chamada já é uma transação)");
  if (/\bset\s+(local\s+)?role\b/i.test(limpo)) avisos.push("troca de papel (set role): a porta recusa — este ensaio é do PC");
  if (/\bcreate\s+index\s+concurrently\b/i.test(limpo)) avisos.push("create index concurrently não roda dentro de transação");
  return avisos;
}

