/**
 * "Line and bar chart" per spec: legend top-right (8px swatches, text-sm
 * neutral-600), six neutral-100 gridlines, text-xs month labels, up to three
 * 2px series lines (brand-600, brand-400, brand-800) with a 10% gradient area
 * under the first. Pure SVG with a viewBox so it scales to its container.
 */

export interface ChartSeries {
  label: string;
  values: number[];
}

const COLORS = ['#7F56D9', '#B692F6', '#53389E'] as const;
const W = 912;
const H = 240;
const LEGEND_H = 20;
const AXIS_H = 18;
const PLOT_TOP = LEGEND_H + 8;
const PLOT_BOTTOM = H - AXIS_H - 6;
const GRID_LINES = 6;

export function LineAreaChart({
  series,
  labels,
  formatValue,
  title,
}: {
  series: ChartSeries[];
  labels: readonly string[];
  formatValue: (v: number) => string;
  title: string;
}) {
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const n = labels.length;
  const x = (i: number) => (n <= 1 ? 0 : (i / (n - 1)) * W);
  const y = (v: number) => PLOT_BOTTOM - (v / max) * (PLOT_BOTTOM - PLOT_TOP);
  const path = (values: number[]) => values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const gradientId = 'chart-area-fill';

  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7F56D9" stopOpacity="0.1" />
            <stop offset="0.9555" stopColor="#7F56D9" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Legend */}
        <g transform={`translate(${W}, 0)`} fontSize="14" fill="#525252">
          {series
            .slice()
            .reverse()
            .reduce<{ nodes: React.ReactNode[]; offset: number }>(
              (acc, s, idx) => {
                const i = series.length - 1 - idx;
                const width = s.label.length * 7.2 + 8 + 8;
                const offset = acc.offset - width;
                acc.nodes.push(
                  <g key={s.label} transform={`translate(${offset}, 0)`}>
                    <rect x="0" y="6" width="8" height="8" fill={COLORS[i]} />
                    <text x="16" y="15">
                      {s.label}
                    </text>
                  </g>,
                );
                return { nodes: acc.nodes, offset: offset - 13 };
              },
              { nodes: [], offset: 0 },
            ).nodes}
        </g>

        {/* Gridlines */}
        {Array.from({ length: GRID_LINES }, (_, i) => {
          const gy = PLOT_TOP + (i / (GRID_LINES - 1)) * (PLOT_BOTTOM - PLOT_TOP);
          return <line key={i} x1="0" x2={W} y1={gy} y2={gy} stroke="#F5F5F5" strokeWidth="1" />;
        })}

        {/* Area under series 1 */}
        {series[0] ? <path d={`${path(series[0].values)} L${W},${PLOT_BOTTOM} L0,${PLOT_BOTTOM} Z`} fill={`url(#${gradientId})`} /> : null}

        {/* Lines */}
        {series.map((s, i) => (
          <path key={s.label} d={path(s.values)} fill="none" stroke={COLORS[i]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        ))}

        {/* X axis */}
        <g fontSize="12" fill="#525252" textAnchor="middle">
          {labels.map((l, i) => (
            <text key={l} x={Math.min(W - 12, Math.max(12, x(i)))} y={H - 3}>
              {l}
            </text>
          ))}
        </g>
      </svg>
      <figcaption className="sr-only">
        {title}. Peak {formatValue(max)}.
      </figcaption>
    </figure>
  );
}
