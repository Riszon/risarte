import type { EtapaDoFranqueado } from "@/lib/documentos/franquia";

/** A cor de cada etapa do franqueado (lista e ficha). */
export const TOM_DA_ETAPA: Record<EtapaDoFranqueado, string> = {
  candidato: "bg-muted text-muted-foreground",
  cof_entregue: "bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-200",
  pre_contrato: "bg-indigo-100 text-indigo-900 dark:bg-indigo-500/15 dark:text-indigo-200",
  contrato: "bg-violet-100 text-violet-900 dark:bg-violet-500/15 dark:text-violet-200",
  implantacao: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  em_operacao: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200",
  encerrado: "bg-muted text-muted-foreground",
};
