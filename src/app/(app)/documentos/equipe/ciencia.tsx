import { formatBrDateTime } from "@/lib/dates";
import { cienciaPorPessoa, textoDaCiencia, type LeituraDaSerie } from "@/lib/documentos/equipamentos";
import type { Leitura } from "@/lib/documentos/dados";

/**
 * A CIÊNCIA DA SÉRIE DE UMA PESSOA (DOC5b, H10): "5 de 6 lidos", com a data
 * de cada leitura confirmada, e o comprovante em PDF. Serve à tela da pessoa
 * e a "Meus documentos".
 */
export function CienciaDaPessoa({ staffId, leitura }: { staffId: string; leitura: Leitura<LeituraDaSerie[]> }) {
  if (leitura.semMigracao || leitura.recusado) return null;
  if (leitura.erro) return <p className="text-sm text-destructive">Não foi possível ler a ciência da Série.</p>;
  const pessoa = cienciaPorPessoa(leitura.dados)[0] ?? null;
  return (
    <div className="space-y-2 text-sm">
      <p className={pessoa && pessoa.atrasados > 0 ? "text-red-700 dark:text-red-300" : ""}>{textoDaCiencia(pessoa)}</p>
      {pessoa && (
        <ul className="divide-y text-xs">
          {pessoa.leituras.map((l) => (
            <li key={l.norm_code} className="flex flex-wrap justify-between gap-2 py-1.5">
              <span>
                <span className="font-mono">{l.norm_code}</span> {l.norm_title} (revisão {l.rev_no})
              </span>
              <span className={!l.has_read && l.atrasado ? "text-red-700 dark:text-red-300" : "text-muted-foreground"}>
                {l.has_read && l.read_at ? `lido em ${formatBrDateTime(l.read_at)}` : l.atrasado ? "não lido (atrasado)" : "ainda não lido (no prazo)"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {pessoa && (
        <a href={`/documentos/ciencia?pessoa=${staffId}`} className="text-xs text-primary hover:underline">
          Baixar o comprovante de ciência
        </a>
      )}
    </div>
  );
}
