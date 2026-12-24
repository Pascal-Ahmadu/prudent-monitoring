'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarDaysIcon } from '@heroicons/react/24/outline';
import { CalendarPanel, formatLabel, parseIso, todayIso, toIso } from './date-field';

/**
 * Date-range button per spec (40px secondary button, calendar icon, text sm
 * semibold) that opens a range calendar: the first click sets the start, the
 * second the end (clicking before the start restarts the range). Days inside
 * the range are tinted. "Apply" submits `from`/`to` through a GET form along
 * with the other query values; "Clear" submits without them.
 */
export function DateRangeButton({
  action,
  from,
  to,
  hidden = {},
  placeholder = 'Select date range',
  className = '',
}: {
  /** Form action (the list path). */
  action: string;
  from: string;
  to: string;
  /** Other query values to carry along. */
  hidden?: Record<string, string>;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(parseIso(from) ? from : '');
  const [end, setEnd] = useState(parseIso(to) ? to : '');
  const [hover, setHover] = useState('');
  const [cursor, setCursor] = useState(start || todayIso());
  const rootRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const today = todayIso();
  const view = parseIso(cursor) ?? parseIso(today)!;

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

  const pick = (iso: string) => {
    if (!start || (start && end) || iso < start) {
      setStart(iso);
      setEnd('');
    } else {
      setEnd(iso);
    }
  };
  // While choosing the end, preview the range up to the hovered day.
  const previewEnd = end || (start && hover && hover >= start ? hover : '');
  const isSelected = (iso: string) => iso === start || iso === end;
  const inRange = (iso: string) => Boolean(start && previewEnd && iso > start && iso < previewEnd);

  const label = from || to ? rangeLabel(from, to) : placeholder;
  const pending = start && !end ? `${formatLabel(start)} to ...` : start && end ? rangeLabel(start, end) : 'No dates chosen';

  const submit = (clear = false) => {
    if (clear) {
      setStart('');
      setEnd('');
    }
    // Let React flush the hidden inputs before the form reads them.
    requestAnimationFrame(() => formRef.current?.requestSubmit());
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-10 w-full items-center justify-start gap-2 rounded-lg border bg-white px-4 text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 focus:outline-none focus:ring-4 focus:ring-brand-100 ${
          open ? 'border-brand-300 ring-4 ring-brand-100' : 'border-neutral-300'
        }`}
      >
        <CalendarDaysIcon className="h-5 w-5 shrink-0 text-neutral-700" strokeWidth={1.5} aria-hidden />
        <span className="truncate">{label}</span>
      </button>

      {open ? (
        <form
          ref={formRef}
          method="get"
          action={action}
          role="dialog"
          aria-label="Choose a date range"
          onMouseLeave={() => setHover('')}
          className="absolute right-0 top-12 z-30 w-[296px] rounded-lg border border-neutral-200 bg-white p-4 shadow-lg"
        >
          {Object.entries(hidden).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {start ? <input type="hidden" name="from" value={start} /> : null}
          {end ? <input type="hidden" name="to" value={end} /> : null}
          <div onMouseOver={(e) => setHover((e.target as HTMLElement).closest<HTMLElement>('[aria-label]')?.dataset.iso ?? hover)}>
            <CalendarPanel
              view={view}
              cursor={cursor}
              today={today}
              isSelected={isSelected}
              inRange={inRange}
              disabledDay={() => false}
              onPick={(iso) => {
                pick(iso);
                setCursor(iso);
              }}
              onMove={(delta) => setCursor(toIso(view.y, view.m + delta, 1))}
            />
          </div>
          <p className="mt-3 text-xs text-neutral-600" aria-live="polite">
            {pending}
          </p>
          <div className="mt-3 flex items-center gap-3 border-t border-neutral-200 pt-3 [&>*]:flex-1">
            <button type="button" onClick={() => submit(true)} className="h-10 rounded-lg border border-neutral-300 bg-white text-sm font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50">
              Clear
            </button>
            <button type="button" onClick={() => submit()} disabled={!start} className="h-10 rounded-lg border border-brand-600 bg-brand-600 text-sm font-semibold text-white shadow-xs hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60">
              Apply
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}

function rangeLabel(from: string, to: string): string {
  if (from && to) return `${formatLabel(from)} to ${formatLabel(to)}`;
  if (from) return `From ${formatLabel(from)}`;
  return `Until ${formatLabel(to)}`;
}
