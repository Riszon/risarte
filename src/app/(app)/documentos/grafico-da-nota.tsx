import { formatIsoDateBr } from "@/lib/dates";
import type { Ponto } from "@/lib/documentos/nota";

/**
 * A evolução da nota (DOC3): SVG à mão, sem biblioteca, como os outros
 * gráficos do sistema. Eixo fixo de 0 a 100%, com as linhas de 70% (onde
 * começa o vermelho) e 90% (onde começa o verde). O número exato fica na dica
 * de cada ponto e na tabela abaixo do gráfico.
 */
export function GraficoDaNota({ pontos, desde }: { pontos: Ponto[]; desde: string | null }) {
  const L = 640;
  const A = 160;
  const m = { e: 34, d: 8, t: 8, b: 22 };
  const w = L - m.e - m.d;
  const h = A - m.t - m.b;
  const validos = pontos.filter((p) => p.score !== null);
  if (validos.length === 0) {
    return <p className="text-sm text-muted-foreground">A evolução começa a ser desenhada a partir da primeira fotografia diária.</p>;
  }
  const x = (i: number) => m.e + (validos.length === 1 ? w / 2 : (i * w) / (validos.length - 1));
  const y = (v: number) => m.t + h - (v / 100) * h;
  const caminho = validos.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.score as number).toFixed(1)}`).join(" ");

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${L} ${A}`} className="h-auto w-full" role="img" aria-label="Evolução da nota de conformidade">
        {[0, 70, 90, 100].map((v) => (
          <g key={v}>
            <line
              x1={m.e}
              x2={L - m.d}
              y1={y(v)}
              y2={y(v)}
              className={v === 70 ? "stroke-red-400/60" : v === 90 ? "stroke-emerald-500/60" : "stroke-border"}
              strokeDasharray={v === 70 || v === 90 ? "4 3" : undefined}
            />
            <text x={m.e - 4} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">
              {v}%
            </text>
          </g>
        ))}
        <path d={caminho} fill="none" strokeWidth={2} className="stroke-primary" />
        {validos.map((p, i) => (
          <circle key={p.day} cx={x(i)} cy={y(p.score as number)} r={3} className="fill-primary">
            <title>{`${formatIsoDateBr(p.day)}: ${(p.score as number).toLocaleString("pt-BR")}%`}</title>
          </circle>
        ))}
        <text x={m.e} y={A - 6} className="fill-muted-foreground text-[10px]">
          {formatIsoDateBr(validos[0].day)}
        </text>
        <text x={L - m.d} y={A - 6} textAnchor="end" className="fill-muted-foreground text-[10px]">
          {formatIsoDateBr(validos[validos.length - 1].day)}
        </text>
      </svg>
      {desde && <p className="text-xs text-muted-foreground">Fotografia diária desde {formatIsoDateBr(desde)}; um ponto por semana.</p>}
    </div>
  );
}
