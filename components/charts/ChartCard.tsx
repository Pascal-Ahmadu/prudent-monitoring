'use client';

import { useId, useState } from 'react';
import { ArrowTrendingDownIcon, ArrowTrendingUpIcon, ChevronDownIcon } from '@heroicons/react/20/solid';
import type { AxisFormat } from './palette';

/**
 * Chart card per the "Chart-01" (line) and "Chart-03" (horizontal grouped
 * bars) specs. Shared shell: #FDFDFD card, #DCDCDC border, 8px radius; header
 * (16/20 padding, 2px gap) with a 20/30 bold title and 14/20 #525252
 * description; body (16/20 padding, 12px gap) with a row of stat cards
 * (48px gap: 14px label + caret menu, 30/38 semibold value, delta row with a
 * 20px trend icon in #10A957 or #FF5E5E), then an axis column, a bordered
 * grid, axis labels and a legend (10px swatches, 16px gap).
 *
 * Line mode: 167px grid, 2px series lines, equal-width x labels, 36px y column.
 * Bar mode: 161px grid, six category rows each holding one 5px bar per
 * series, numeric x ticks, 24px category column.
 *
 * The caret menu on a stat and the legend swatches toggle series visibility.
 */

export interface ChartStat {
  key: string;
  label: string;
  value: string;
  /** Fraction, e.g. 0.125 for +12.5%. Null shows "No prior data". */
  change: number | null;
  changeLabel?: string;
}

export interface ChartSeries {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
}

export { CHART_COLORS } from './palette';

const LINE_GRID_H = 167;
const BAR_GRID_H = 161;
const LINE_H_LINES = [16.77, 32.93, 49.1, 65.27, 81.44];
const LINE_V_LINES = [16.82, 33.38, 49.81, 66.36, 82.92];
const BAR_H_LINES = [15.53, 32.3, 49.07, 65.84, 82.61];
const BAR_V_LINES = [10.94, 26.6, 42.2, 57.8, 73.4, 89];
const BAR_TICKS = 7;
const Y_TICKS = 7;

type Props = {
  title: string;
  description: string;
  stats: ChartStat[];
  series: ChartSeries[];
  /** Line mode: x labels (months). Bar mode: category labels (one per row). */
  labels: string[];
  /**
   * How axis values are formatted (serialisable so server components can pass it):
   * 'naira-millions' → ₦210m, 'naira-thousands' → ₦750k / ₦1.2m, 'count' → 3.
   */
  format: AxisFormat;
  /** 'line' = Chart-01, 'bar' = Chart-03 (horizontal groups), 'column' = Chart-04 (vertical groups). */
  kind?: 'line' | 'bar' | 'column';
  /** For narrow (282px) slots: stats in a two-column grid with 20px values instead of a 48px-gap row of 30px values. */
  compact?: boolean;
};

/** Axis formatters take the decimals the tick step needs, so neighbouring ticks never collapse to the same label. */
const FORMATTERS: Record<AxisFormat, (v: number, decimals: number) => string> = {
  'naira-millions': (v, d) => `₦${v.toFixed(d)}m`,
  'naira-thousands': (v, d) => (v >= 1000 ? `₦${Number((v / 1000).toFixed(Math.max(2, d)))}m` : `₦${v.toFixed(d)}k`),
  count: (v) => v.toFixed(0),
};

const NICE_STEPS = [1, 2, 2.5, 5, 10];

/**
 * The value between two ticks: 1, 2, 2.5 or 5 times a power of ten, so the six
 * intervals land on readable values. Counts always step by whole numbers.
 */
function niceStep(rawMax: number, format: AxisFormat): number {
  const rough = Math.max(rawMax, 1) / (Y_TICKS - 1);
  if (format === 'count') return Math.ceil(rough);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  return (NICE_STEPS.find((s) => s * magnitude >= rough) ?? 10) * magnitude;
}

/** Decimal places needed to print the step exactly (0.5 → 1, 0.25 → 2), capped at two. */
function decimalsFor(step: number): number {
  for (let d = 0; d < 2; d++) if (Math.abs(step * 10 ** d - Math.round(step * 10 ** d)) < 1e-9) return d;
  return 2;
}

export function ChartCard({ title, description, stats, series, labels, format, kind = 'line', compact = false }: Props) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const baseId = useId();

  const visible = series.filter((s) => !hidden.has(s.key));
  const step = niceStep(Math.max(1, ...visible.flatMap((s) => s.values.filter((v): v is number => v !== null))), format);
  const max = step * (Y_TICKS - 1);
  const decimals = decimalsFor(step);
  const formatValue = (v: number) => FORMATTERS[format](v, decimals);

  const toggle = (key: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <section className="flex w-full flex-col rounded-lg border border-[#DCDCDC] bg-[#FDFDFD]">
      <header className="flex flex-col gap-0.5 border-b border-[#DCDCDC] px-5 py-4">
        <h2 className="text-xl font-bold leading-[30px] text-[#292929]">{title}</h2>
        <p className="text-sm leading-5 text-[#525252]">{description}</p>
      </header>

      <div className="flex flex-col gap-3 px-5 py-4">
        <div className={compact ? 'flex flex-col divide-y divide-[#F1F1F1]' : 'flex flex-wrap items-start gap-x-12 gap-y-4'}>
          {stats.map((stat) => {
            const isHidden = hidden.has(stat.key);
            const hasSeries = series.some((s) => s.key === stat.key);
            const menuId = `${baseId}-${stat.key}`;
            const up = stat.change !== null && stat.change >= 0;
            return (
              <div key={stat.key} className={compact ? 'relative flex items-center justify-between gap-3 py-1.5' : 'relative flex flex-col gap-2'}>
                <button
                  type="button"
                  aria-haspopup={hasSeries ? 'menu' : undefined}
                  aria-expanded={hasSeries ? openMenu === stat.key : undefined}
                  aria-controls={hasSeries ? menuId : undefined}
                  disabled={!hasSeries}
                  onClick={() => setOpenMenu((m) => (m === stat.key ? null : stat.key))}
                  className={`inline-flex items-center gap-2 text-left text-sm leading-5 ${isHidden ? 'text-[#A3A3A3] line-through' : 'text-[#292929]'}`}
                >
                  {stat.label}
                  <ChevronDownIcon className="h-3 w-3" aria-hidden />
                </button>
                {hasSeries && openMenu === stat.key ? (
                  <div id={menuId} role="menu" className="absolute left-0 top-7 z-10 w-44 rounded-md border border-neutral-200 bg-white py-1 shadow-lg">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        toggle(stat.key);
                        setOpenMenu(null);
                      }}
                      className="block w-full px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-50"
                    >
                      {isHidden ? 'Show on chart' : 'Hide from chart'}
                    </button>
                  </div>
                ) : null}
                <span className={compact ? 'flex shrink-0 items-baseline gap-2' : 'contents'}>
                  <span className={compact ? 'text-xl font-semibold leading-7 text-[#292929]' : 'text-[30px] font-semibold leading-[38px] text-[#292929]'}>{stat.value}</span>
                  {stat.change !== null ? (
                    <span className={`inline-flex items-center gap-1 whitespace-nowrap leading-5 ${compact ? 'text-xs' : 'text-sm'} ${up ? 'text-[#10A957]' : 'text-[#FF5E5E]'}`}>
                      {up ? <ArrowTrendingUpIcon className="h-5 w-5 shrink-0" aria-hidden /> : <ArrowTrendingDownIcon className="h-5 w-5 shrink-0" aria-hidden />}
                      {`${up ? '+' : ''}${(stat.change * 100).toFixed(1)}%`}
                      {stat.changeLabel && !compact ? <span className="text-[#525252]"> {stat.changeLabel}</span> : null}
                    </span>
                  ) : (
                    <span className={`whitespace-nowrap leading-5 text-[#A3A3A3] ${compact ? 'text-xs' : 'text-sm'}`}>{compact ? 'No prior' : 'No prior data'}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {kind === 'line' ? (
          <LinePlot title={title} series={visible} labels={labels} max={max} formatValue={formatValue} />
        ) : kind === 'bar' ? (
          <BarPlot title={title} series={visible} labels={labels} max={max} formatValue={formatValue} />
        ) : (
          <ColumnPlot title={title} series={visible} labels={labels} max={max} formatValue={formatValue} />
        )}

        <div className={compact ? 'grid grid-cols-2 gap-x-3 gap-y-1 pt-2' : 'flex flex-wrap items-center gap-4 pt-2'}>
          {series.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => toggle(s.key)}
              aria-pressed={!hidden.has(s.key)}
              className={`inline-flex items-center gap-1.5 text-xs leading-[18px] text-[#525252] ${hidden.has(s.key) ? 'opacity-40' : ''}`}
            >
              <span className="h-2.5 w-2.5" style={{ background: s.color }} aria-hidden />
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

type PlotProps = { title: string; series: ChartSeries[]; labels: string[]; max: number; formatValue: (v: number) => string };

/** Seven value ticks, top to bottom. Spec column is 36px; it grows for longer amounts rather than truncating. */
function YAxis({ max, formatValue }: { max: number; formatValue: (v: number) => string }) {
  return (
    <div className="flex min-w-9 shrink-0 flex-col justify-between text-right text-xs leading-[18px] text-[#525252]" style={{ height: LINE_GRID_H }} aria-hidden>
      {Array.from({ length: Y_TICKS }, (_, i) => (
        <span key={i} className="whitespace-nowrap">
          {formatValue((max * (Y_TICKS - 1 - i)) / (Y_TICKS - 1))}
        </span>
      ))}
    </div>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

function LinePlot({ title, series, labels, max, formatValue }: PlotProps) {
  const n = Math.max(1, labels.length);
  const toPath = (values: (number | null)[]) =>
    values.reduce<{ d: string; pen: boolean }>(
      (acc, v, i) => {
        if (v === null) return { d: acc.d, pen: false };
        const x = n === 1 ? 50 : (i / (n - 1)) * 100;
        const y = 100 - (v / max) * 100;
        return { d: `${acc.d}${acc.pen ? ' L' : ' M'}${x.toFixed(2)},${y.toFixed(2)}`, pen: true };
      },
      { d: '', pen: false },
    ).d;

  return (
    <div className="flex gap-3">
      <YAxis max={max} formatValue={formatValue} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="relative w-full overflow-visible rounded-lg border border-[#F1F1F1]" style={{ height: LINE_GRID_H }}>
          {LINE_H_LINES.map((t) => (
            <div key={`h${t}`} className="absolute inset-x-0 border-t border-[#F1F1F1]" style={{ top: `${t}%` }} aria-hidden />
          ))}
          {LINE_V_LINES.map((l) => (
            <div key={`v${l}`} className="absolute inset-y-0 border-l border-[#F1F1F1]" style={{ left: `${l}%` }} aria-hidden />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label={`${title}: ${series.map((s) => s.label).join(', ')}`}>
            {series.map((s) => (
              <path key={s.key} d={toPath(s.values)} fill="none" stroke={s.color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
            ))}
          </svg>
          {/* Point markers so a series with a single observation is still visible. */}
          {series.map((s) =>
            s.values.map((v, i) =>
              v === null ? null : (
                <span
                  key={`${s.key}-${i}`}
                  aria-hidden
                  className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{ left: `${n === 1 ? 50 : (i / (n - 1)) * 100}%`, top: `${100 - (v / max) * 100}%`, background: s.color }}
                />
              ),
            ),
          )}
        </div>
        <div className="flex text-center text-xs leading-[18px] text-[#525252]" aria-hidden>
          {labels.map((l, i) => (
            <span key={`${l}-${i}`} className="flex-1">
              {l}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Chart-04: vertical grouped columns per label, 20px wide at spec width, rising from the baseline. */
function ColumnPlot({ title, series, labels, max, formatValue }: PlotProps) {
  const groups = Math.max(1, labels.length);
  const groupW = 100 / groups;
  // Spec: 20px columns inside a 132px group on a 794px grid → ~2.5% each.
  const colW = Math.min(2.52, groupW / (series.length + 1));
  return (
    <div className="flex gap-3">
      <YAxis max={max} formatValue={formatValue} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="relative w-full overflow-visible rounded-lg border border-[#F1F1F1]" style={{ height: LINE_GRID_H }}>
          {LINE_H_LINES.map((t) => (
            <div key={`h${t}`} className="absolute inset-x-0 border-t border-[#F1F1F1]" style={{ top: `${t}%` }} aria-hidden />
          ))}
          {LINE_V_LINES.map((l) => (
            <div key={`v${l}`} className="absolute inset-y-0 border-l border-[#F1F1F1]" style={{ left: `${l}%` }} aria-hidden />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label={`${title}: ${series.map((s) => s.label).join(', ')}`}>
            {labels.map((_, g) => {
              const stackW = series.length * colW;
              const start = g * groupW + (groupW - stackW) / 2;
              return series.map((s, si) => {
                const v = s.values[g];
                if (v === null || v === undefined) return null;
                const h = (v / max) * 100;
                return <rect key={`${s.key}-${g}`} x={(start + si * colW).toFixed(2)} y={(100 - h).toFixed(2)} width={colW.toFixed(2)} height={h.toFixed(2)} fill={s.color} />;
              });
            })}
          </svg>
        </div>
        <div className="flex text-center text-xs leading-[18px] text-[#525252]" aria-hidden>
          {labels.map((l, i) => (
            <span key={`${l}-${i}`} className="flex-1">
              {l}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function BarPlot({ title, series, labels, max, formatValue }: PlotProps) {
  const rows = labels.length;
  const barH = series.length > 0 ? Math.min(5.4, (100 / Math.max(1, rows)) / (series.length + 1)) : 5.4;
  return (
    <div className="flex gap-3">
      <div className="flex w-6 shrink-0 flex-col justify-around text-xs leading-[18px] text-[#525252]" style={{ height: BAR_GRID_H }} aria-hidden>
        {labels.map((l, i) => (
          <span key={`${l}-${i}`} className="truncate" title={l}>
            {initials(l)}
          </span>
        ))}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="relative w-full overflow-hidden rounded-lg border border-[#F1F1F1]" style={{ height: BAR_GRID_H }}>
          {BAR_H_LINES.map((t) => (
            <div key={`h${t}`} className="absolute inset-x-0 border-t border-[#F1F1F1]" style={{ top: `${t}%` }} aria-hidden />
          ))}
          {BAR_V_LINES.map((l) => (
            <div key={`v${l}`} className="absolute inset-y-0 border-l border-[#F1F1F1]" style={{ left: `${l}%` }} aria-hidden />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label={`${title}: ${series.map((s) => s.label).join(', ')}`}>
            {labels.map((_, row) => {
              const groupTop = (row / Math.max(1, rows)) * 100;
              const groupH = 100 / Math.max(1, rows);
              const stackH = series.length * barH;
              const offset = groupTop + (groupH - stackH) / 2;
              return series.map((s, si) => {
                const v = s.values[row];
                if (v === null || v === undefined) return null;
                return <rect key={`${s.key}-${row}`} x="0" y={(offset + si * barH).toFixed(2)} width={((v / max) * 100).toFixed(2)} height={barH.toFixed(2)} fill={s.color} />;
              });
            })}
          </svg>
        </div>
        <div className="flex text-center text-xs leading-[18px] text-[#525252]" aria-hidden>
          {Array.from({ length: BAR_TICKS }, (_, i) => (
            <span key={i} className="flex-1">
              {formatValue((max * i) / (BAR_TICKS - 1))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
