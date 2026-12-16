/**
 * 4034 (spec 25.3, item 3): o selo do MED do Pix, igual em todas as telas que
 * mostram a cobrança (a ficha, o Painel de cobranças, as mensalidades, as
 * Cobranças da venda e o Empresarial). Sem MED, não desenha nada.
 */
import { seloDoMed, type MedDaCobranca } from "@/lib/asaas/med";

export function SeloDoMed({ med, compacto = false }: { med: MedDaCobranca | null | undefined; compacto?: boolean }) {
  const s = seloDoMed(med);
  if (!s) return null;
  const cor = s.aberto
    ? "border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-200"
    : "border-border bg-muted text-muted-foreground";
  if (compacto) {
    return (
      <span title={s.texto} className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[11px] font-medium ${cor}`}>
        {s.rotulo}
      </span>
    );
  }
  return (
    <p className={`rounded-md border p-2 text-xs ${cor}`}>
      <strong>{s.rotulo}.</strong> {s.texto}
    </p>
  );
}
