'use client';

import { useEffect, useRef, useState } from 'react';
import { AdjustmentsHorizontalIcon } from '@heroicons/react/20/solid';
import { Button } from '@/components/ui/button';

export interface FilterOption {
  value: string;
  label: string;
  /** Optional count shown next to the option. */
  count?: number;
}

export type FilterGroup =
  | { key: string; label: string; type: 'checkbox'; options: FilterOption[]; selected: string[] }
  | { key: string; label: string; type: 'radio'; options: FilterOption[]; selected: string }
  | { key: string; label: string; type: 'range'; minKey: string; maxKey: string; min: string; max: string; unit?: string; placeholderMin?: string; placeholderMax?: string };

/** Values currently applied across all groups, for the chip row and the button badge. */
export function activeFilterCount(groups: FilterGroup[]): number {
  return groups.reduce((n, g) => {
    if (g.type === 'checkbox') return n + g.selected.length;
    if (g.type === 'radio') return n + (g.selected ? 1 : 0);
    return n + (g.min ? 1 : 0) + (g.max ? 1 : 0);
  }, 0);
}

/**
 * CRM-style filter panel: one button that opens a panel of grouped filters
 * (multi-select checkboxes, single-choice radios, numeric ranges), combined
 * with AND across groups and OR within a group. Apply submits a GET form so
 * the result is a shareable URL; Clear all drops every filter but keeps the
 * view, tab and search. The button shows how many filters are active.
 *
 * The panel drops down below the button, right-aligned, three groups per
 * row; long option lists scroll inside their group so the panel stays short.
 */
export function FilterPanel({ basePath, hidden = {}, groups, clearHref }: { basePath: string; hidden?: Record<string, string>; groups: FilterGroup[]; clearHref: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = activeFilterCount(groups);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const field = 'h-10 w-full rounded-lg border border-neutral-300 px-3 text-sm text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100';
  const columns = Math.min(groups.length, 3);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-10 items-center gap-2 rounded-lg border bg-white px-4 text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 ${open || active > 0 ? 'border-brand-300' : 'border-neutral-300'}`}
      >
        <AdjustmentsHorizontalIcon className="h-5 w-5 text-neutral-700" aria-hidden />
        Filters
        {active > 0 ? <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-50 px-1.5 text-xs font-medium text-brand-700">{active}</span> : null}
      </button>

      {open ? (
        <form
          method="get"
          action={basePath}
          role="dialog"
          aria-label="Filters"
          className="absolute right-0 top-full z-30 mt-2 flex w-[min(720px,calc(100vw-32px))] flex-col gap-4 rounded-lg border border-neutral-200 bg-white p-4 shadow-lg"
        >
          {Object.entries(hidden)
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <input key={k} type="hidden" name={k} value={v} />
            ))}
          <div className={`grid gap-x-6 gap-y-5 ${columns === 1 ? 'grid-cols-1' : columns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'}`}>
            {groups.map((g) => (
              <fieldset key={g.key} className="flex min-w-0 flex-col gap-2">
                <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">{g.label}</legend>
                {g.type === 'checkbox' ? (
                  <div className="flex max-h-44 flex-col gap-2 overflow-y-auto pr-1">
                    {g.options.length === 0 ? <span className="text-sm text-neutral-500">Nothing to filter on</span> : null}
                    {g.options.map((o) => (
                      <label key={o.value} className="flex cursor-pointer items-center gap-2 text-sm text-neutral-700">
                        <input type="checkbox" name={g.key} value={o.value} defaultChecked={g.selected.includes(o.value)} className="h-4 w-4 shrink-0 rounded border-neutral-300 text-brand-600 focus:ring-brand-100" />
                        <span className="truncate">{o.label}</span>
                        {o.count !== undefined ? <span className="ml-auto shrink-0 text-xs text-neutral-400">{o.count}</span> : null}
                      </label>
                    ))}
                  </div>
                ) : null}
                {g.type === 'radio' ? (
                  <div className="flex flex-col gap-2">
                    {g.options.map((o) => (
                      <label key={o.value} className="flex cursor-pointer items-center gap-2 text-sm text-neutral-700">
                        <input type="radio" name={g.key} value={o.value} defaultChecked={g.selected === o.value} className="h-4 w-4 shrink-0 border-neutral-300 text-brand-600 focus:ring-brand-100" />
                        <span className="truncate">{o.label}</span>
                        {o.count !== undefined ? <span className="ml-auto shrink-0 text-xs text-neutral-400">{o.count}</span> : null}
                      </label>
                    ))}
                  </div>
                ) : null}
                {g.type === 'range' ? (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1 text-xs text-neutral-600">
                      From{g.unit ? ` (${g.unit})` : ''}
                      <input type="number" inputMode="decimal" min={0} step="any" name={g.minKey} defaultValue={g.min} placeholder={g.placeholderMin ?? '0'} className={field} />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-neutral-600">
                      To{g.unit ? ` (${g.unit})` : ''}
                      <input type="number" inputMode="decimal" min={0} step="any" name={g.maxKey} defaultValue={g.max} placeholder={g.placeholderMax ?? 'Any'} className={field} />
                    </label>
                  </div>
                ) : null}
              </fieldset>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-neutral-200 pt-3">
            <a href={clearHref} className="text-sm font-semibold text-neutral-600 hover:text-neutral-900">
              Clear all
            </a>
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" size="md" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="md">
                Apply filters
              </Button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}
