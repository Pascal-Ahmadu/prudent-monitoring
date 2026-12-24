import Link from 'next/link';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/20/solid';

/**
 * The spec's 400px search input as a GET form. `hidden` carries the rest of
 * the page's URL state so a search never drops a tab, filter or date range.
 */
export function SearchBox({ action, value, placeholder, hidden = {}, className = '' }: { action: string; value: string; placeholder: string; hidden?: Record<string, string | string[]>; className?: string }) {
  return (
    <form method="get" action={action} role="search" className={`w-full sm:w-[400px] ${className}`}>
      {Object.entries(hidden).flatMap(([k, v]) => (Array.isArray(v) ? v : v ? [v] : []).map((x, i) => <input key={`${k}-${i}`} type="hidden" name={k} value={x} />))}
      <label className="relative block">
        <span className="sr-only">{placeholder}</span>
        <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={value}
          placeholder={placeholder}
          className="h-11 w-full rounded-lg border border-neutral-300 bg-white py-2.5 pl-11 pr-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100"
        />
      </label>
    </form>
  );
}

export interface Chip {
  label: string;
  href: string;
}

/** Applied filters as removable pills (24px, brand-50), with "Clear all" once there is more than one. */
export function FilterChips({ chips, clearHref }: { chips: Chip[]; clearHref?: string }) {
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {chips.map((chip) => (
        <Link key={chip.label + chip.href} href={chip.href} className="inline-flex h-6 items-center gap-1 rounded-2xl bg-brand-50 py-0.5 pl-2.5 pr-2 text-sm font-medium text-brand-700 hover:bg-brand-100">
          {chip.label}
          <XMarkIcon className="h-3 w-3 text-brand-500" aria-hidden />
          <span className="sr-only">(remove filter)</span>
        </Link>
      ))}
      {clearHref && chips.length > 1 ? (
        <Link href={clearHref} className="text-sm font-semibold text-neutral-600 hover:text-neutral-900">
          Clear all
        </Link>
      ) : null}
    </div>
  );
}
