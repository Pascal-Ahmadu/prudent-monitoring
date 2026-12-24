/**
 * Three concentric progress rings per the "Activity gauge" spec: 240px box,
 * rings of 224 / 184 / 144 px with a 16px stroke on a neutral-100 track,
 * coloured brand-800 / brand-600 / brand-400, and a 30/38 number in the centre.
 * Pure SVG, server-renderable.
 */

export interface GaugeRing {
  label: string;
  /** 0..1 */
  value: number;
}

const SIZE = 240;
const STROKE = 16;
const DIAMETERS = [224, 184, 144] as const;
const COLORS = ['#53389E', '#7F56D9', '#B692F6'] as const;
const TRACK = '#F5F5F5';

export function ActivityGauge({ rings, centre, centreLabel }: { rings: [GaugeRing, GaugeRing, GaugeRing]; centre: string; centreLabel?: string }) {
  const c = SIZE / 2;
  return (
    <figure className="flex flex-col items-start gap-4">
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={rings.map((r) => `${r.label} ${Math.round(r.value * 100)}%`).join(', ')}>
        {rings.map((ring, i) => {
          const r = (DIAMETERS[i] - STROKE) / 2;
          const circumference = 2 * Math.PI * r;
          const dash = circumference * Math.min(1, Math.max(0, ring.value));
          return (
            <g key={ring.label} transform={`rotate(-90 ${c} ${c})`}>
              <circle cx={c} cy={c} r={r} fill="none" stroke={TRACK} strokeWidth={STROKE} />
              <circle
                cx={c}
                cy={c}
                r={r}
                fill="none"
                stroke={COLORS[i]}
                strokeWidth={STROKE}
                strokeLinecap="round"
                strokeDasharray={`${dash} ${circumference - dash}`}
              />
            </g>
          );
        })}
        <text x={c - 1} y={c} textAnchor="middle" dominantBaseline="central" fontSize="30" fontWeight="600" fill="#171717" style={{ fontFamily: 'inherit' }}>
          {centre}
        </text>
      </svg>
      <figcaption className="flex flex-col gap-1.5 text-sm text-neutral-600">
        {centreLabel ? <span className="text-neutral-500">{centreLabel}</span> : null}
        {rings.map((ring, i) => (
          <span key={ring.label} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: COLORS[i] }} aria-hidden />
            {ring.label}
            <span className="ml-auto font-medium text-neutral-900">{Math.round(ring.value * 100)}%</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
