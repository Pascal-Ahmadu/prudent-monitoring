'use client';

import { useState } from 'react';
import { PlusIcon, XMarkIcon } from '@heroicons/react/20/solid';
import type { ObservedMetric } from '@/lib/domain/types';

/**
 * Repeating "metric / value" rows for a monitoring report's other observed
 * metrics (stock on hand, moisture, bags counted, sale price achieved...).
 * Submits as parallel `metricLabel` / `metricValue` fields; empty rows are
 * dropped server-side. "Add another" follows the modal spec's link button.
 */
export function ObservedMetricsFields({ initial = [], max = 20, disabled }: { initial?: ObservedMetric[]; max?: number; disabled?: boolean }) {
  const [rows, setRows] = useState<ObservedMetric[]>(initial.length > 0 ? initial : [{ label: '', value: '' }]);
  const field = 'h-11 w-full rounded-lg border border-neutral-300 bg-white px-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100';
  const update = (i: number, key: keyof ObservedMetric, value: string) => setRows((r) => r.map((row, j) => (j === i ? { ...row, [key]: value } : row)));

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium text-neutral-700">Other observed metrics</legend>
      <p className="text-xs text-neutral-500">Anything else measured on the visit, one per row.</p>
      {rows.map((row, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
          <input type="text" name="metricLabel" value={row.label} onChange={(e) => update(i, 'label', e.target.value)} placeholder="e.g. Bags counted" maxLength={60} aria-label={`Metric ${i + 1} name`} disabled={disabled} className={field} />
          <input type="text" name="metricValue" value={row.value} onChange={(e) => update(i, 'value', e.target.value)} placeholder="e.g. 1,600 x 50 kg" maxLength={120} aria-label={`Metric ${i + 1} value`} disabled={disabled} className={field} />
          <button
            type="button"
            aria-label={`Remove metric ${i + 1}`}
            disabled={disabled || rows.length === 1}
            onClick={() => setRows((r) => r.filter((_, j) => j !== i))}
            className="grid h-9 w-9 place-items-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <XMarkIcon className="h-5 w-5" aria-hidden />
          </button>
        </div>
      ))}
      <button
        type="button"
        disabled={disabled || rows.length >= max}
        onClick={() => setRows((r) => [...r, { label: '', value: '' }])}
        className="inline-flex items-center gap-1 self-start text-sm font-semibold text-brand-700 hover:text-brand-800 disabled:text-neutral-400"
      >
        <PlusIcon className="h-5 w-5" aria-hidden />
        Add another
      </button>
    </fieldset>
  );
}
