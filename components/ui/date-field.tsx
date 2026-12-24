'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/20/solid';
import { CalendarDaysIcon } from '@heroicons/react/24/outline';
import { isInside, Popover } from './popover';

export const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const pad = (n: number) => String(n).padStart(2, '0');
export const toIso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
export const parseIso = (iso: string): { y: number; m: number; d: number } | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo && date.getUTCDate() === d ? { y, m: mo, d } : null;
};
export const todayIso = () => {
  const t = new Date();
  return toIso(t.getFullYear(), t.getMonth(), t.getDate());
};
export const formatLabel = (iso: string) => {
  const p = parseIso(iso);
  return p ? `${p.d} ${MONTHS[p.m].slice(0, 3)} ${p.y}` : '';
};
/** Six rows of seven ISO dates for the month, Monday first, padded with neighbours. */
export const monthGrid = (y: number, m: number): string[] => {
  const firstDow = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const start = new Date(Date.UTC(y, m, 1 - firstDow));
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    return toIso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  });
};
export const shiftIso = (iso: string, days: number) => {
  const p = parseIso(iso) ?? parseIso(todayIso())!;
  const d = new Date(Date.UTC(p.y, p.m, p.d + days));
  return toIso(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

export interface DateFieldProps {
  id: string;
  name: string;
  label: string;
  /** YYYY-MM-DD */
  defaultValue?: string;
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  /** Earliest / latest selectable day, YYYY-MM-DD. */
  min?: string;
  max?: string;
  size?: 'md' | 'sm';
  hideLabel?: boolean;
  className?: string;
  onChange?: (iso: string) => void;
}

/**
 * Custom date field (no native picker): a 44px trigger styled like the input
 * spec with a leading calendar icon, opening a calendar popover (white, 8px
 * radius, neutral-200 border, shadow-lg) with a month header and chevrons,
 * Mo-Su weekday row, a 6×7 day grid (today ringed, the chosen day filled in
 * brand-600) and Clear / Today links. The value is submitted as YYYY-MM-DD
 * through a hidden input. Keyboard: arrows move a day/week, PageUp/PageDown a
 * month, Enter picks, Escape closes.
 */
export function DateField({
  id,
  name,
  label,
  defaultValue = '',
  placeholder = 'Select date',
  hint,
  error,
  required,
  min,
  max,
  size = 'md',
  hideLabel = false,
  className = '',
  onChange,
}: DateFieldProps) {
  const [value, setValue] = useState(parseIso(defaultValue) ? defaultValue : '');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => value || todayIso());
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const gridId = useId();
  const today = todayIso();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const view = parseIso(cursor) ?? parseIso(today)!;
  const disabledDay = (iso: string) => (min !== undefined && iso < min) || (max !== undefined && iso > max);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!isInside(rootRef.current, e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const openAt = () => {
    setCursor(value || today);
    setOpen(true);
  };
  const pick = (iso: string) => {
    if (disabledDay(iso)) return;
    setValue(iso);
    setCursor(iso);
    setOpen(false);
    onChange?.(iso);
  };
  const clear = () => {
    setValue('');
    setOpen(false);
    onChange?.('');
  };
  const moveMonth = (delta: number) => setCursor(toIso(view.y, view.m + delta, 1));

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in moves) {
      e.preventDefault();
      if (!open) openAt();
      else setCursor((c) => shiftIso(c, moves[e.key]));
      return;
    }
    switch (e.key) {
      case 'PageUp':
      case 'PageDown':
        if (open) {
          e.preventDefault();
          moveMonth(e.key === 'PageUp' ? -1 : 1);
        }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (open) pick(cursor);
        else openAt();
        break;
      case 'Escape':
        if (open) {
          e.preventDefault();
          setOpen(false);
        }
        break;
      case 'Backspace':
      case 'Delete':
        if (value) {
          e.preventDefault();
          clear();
        }
        break;
      case 'Tab':
        setOpen(false);
        break;
    }
  };

  const trigger = size === 'sm' ? 'h-10 text-sm' : 'h-11 text-base';

  return (
    <div ref={rootRef} className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-neutral-700'}>
        {label}
      </label>
      <div className="relative">
        <input type="hidden" name={name} value={value} />
        <button
          ref={triggerRef}
          id={id}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={gridId}
          aria-describedby={describedBy}
          data-required={required || undefined}
          data-invalid={error ? true : undefined}
          onClick={() => (open ? setOpen(false) : openAt())}
          onKeyDown={onKeyDown}
          className={`flex w-full items-center gap-2 rounded-lg border bg-white py-2.5 pl-3.5 pr-3.5 text-left shadow-xs focus:outline-none focus:ring-4 ${trigger} ${
            error ? 'border-error-500 focus:border-error-500 focus:ring-error-500/15' : 'border-neutral-300 focus:border-brand-300 focus:ring-brand-100'
          } ${open && !error ? 'border-brand-300 ring-4 ring-brand-100' : ''}`}
        >
          <CalendarDaysIcon className="h-5 w-5 shrink-0 text-neutral-500" strokeWidth={1.5} aria-hidden />
          <span className={`truncate ${value ? 'text-neutral-900' : 'text-neutral-500'}`}>{value ? formatLabel(value) : placeholder}</span>
        </button>

        <Popover anchorRef={triggerRef} open={open} width={296} estimatedHeight={380} id={gridId} role="dialog" aria-label={`Choose ${label.toLowerCase()}`}>
          <div className="rounded-lg border border-neutral-200 bg-white p-4 shadow-lg">
            <CalendarPanel
              view={view}
              cursor={cursor}
              today={today}
              isSelected={(iso) => iso === value}
              disabledDay={disabledDay}
              onPick={pick}
              onMove={moveMonth}
              footer={
                <>
                  <button type="button" onClick={clear} className="rounded px-1 text-neutral-600 hover:text-neutral-900">
                    Clear
                  </button>
                  <button type="button" onClick={() => pick(today)} disabled={disabledDay(today)} className="rounded px-1 text-brand-700 hover:text-brand-800 disabled:text-neutral-400">
                    Today
                  </button>
                </>
              }
            />
          </div>
        </Popover>
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-error-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-neutral-600">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The calendar body shared by the single-date and date-range pickers: month
 * header with chevrons, Mo-Su row and a 6×7 grid. Days render as 36px
 * circles: chosen days filled brand-600, days inside a range tinted brand-50,
 * today in brand-700, the keyboard cursor ringed.
 */
export function CalendarPanel({
  view,
  cursor,
  today,
  isSelected,
  inRange,
  disabledDay,
  onPick,
  onMove,
  footer,
}: {
  view: { y: number; m: number };
  cursor: string;
  today: string;
  isSelected: (iso: string) => boolean;
  inRange?: (iso: string) => boolean;
  disabledDay: (iso: string) => boolean;
  onPick: (iso: string) => void;
  onMove: (delta: number) => void;
  footer?: React.ReactNode;
}) {
  const days = monthGrid(view.y, view.m);
  return (
    <>
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => onMove(-1)} className="grid h-8 w-8 place-items-center rounded-md text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900">
          <ChevronLeftIcon className="h-5 w-5" aria-hidden />
        </button>
        <span className="text-sm font-semibold text-neutral-900" aria-live="polite">
          {MONTHS[view.m]} {view.y}
        </span>
        <button type="button" aria-label="Next month" onClick={() => onMove(1)} className="grid h-8 w-8 place-items-center rounded-md text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900">
          <ChevronRightIcon className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-7 text-center text-sm font-medium text-neutral-700">
        {WEEKDAYS.map((w) => (
          <span key={w} className="h-8 leading-8">
            {w}
          </span>
        ))}
      </div>
      <div role="grid" className="grid grid-cols-7 gap-y-1 text-center text-sm">
        {days.map((iso) => {
          const inMonth = iso.slice(0, 7) === `${view.y}-${pad(view.m + 1)}`;
          const selected = isSelected(iso);
          const between = !selected && (inRange?.(iso) ?? false);
          const isCursor = iso === cursor;
          const isToday = iso === today;
          const off = disabledDay(iso);
          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              tabIndex={-1}
              aria-selected={selected}
              aria-current={isToday ? 'date' : undefined}
              aria-label={formatLabel(iso)}
              data-iso={iso}
              disabled={off}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onPick(iso)}
              className={`mx-auto grid h-9 w-9 place-items-center rounded-full transition-colors ${
                selected
                  ? 'bg-brand-600 font-semibold text-white'
                  : off
                    ? 'cursor-not-allowed text-neutral-300'
                    : between
                      ? 'bg-brand-50 text-brand-700'
                      : inMonth
                        ? 'text-neutral-900 hover:bg-brand-50'
                        : 'text-neutral-400 hover:bg-neutral-50'
              } ${isCursor && !selected ? 'ring-2 ring-brand-300' : ''} ${isToday && !selected ? 'font-semibold text-brand-700' : ''}`}
            >
              {Number(iso.slice(8, 10))}
            </button>
          );
        })}
      </div>
      {footer ? <div className="mt-3 flex items-center justify-between border-t border-neutral-200 pt-3 text-sm font-semibold">{footer}</div> : null}
    </>
  );
}
