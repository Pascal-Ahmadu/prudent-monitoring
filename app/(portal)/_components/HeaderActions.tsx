'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BellIcon, Cog6ToothIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';

/**
 * Header "Actions" group per spec: three 40×40 icon buttons (padding 10,
 * radius 6, 20px brand-300 icons) with 4px gaps: search, settings, bell.
 * Search expands an inline field that submits to the role's list page.
 */
export function HeaderActions({ searchPath, settingsPath, alertsPath, openAlerts }: { searchPath: string; settingsPath: string; alertsPath: string; openAlerts: number }) {
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searching) inputRef.current?.focus();
  }, [searching]);

  const btn = 'relative grid h-10 w-10 place-items-center rounded-md p-2.5 text-brand-300 transition-colors hover:bg-brand-600 hover:text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30';

  return (
    <div className="flex items-center gap-1">
      {searching ? (
        <form method="get" action={searchPath} role="search" className="relative flex items-center">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 h-5 w-5 text-neutral-500" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            name="q"
            placeholder="Search transactions"
            aria-label="Search transactions"
            className="h-10 w-56 rounded-md border border-brand-500 bg-white pl-10 pr-9 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-4 focus:ring-white/30 sm:w-72"
            onKeyDown={(e) => {
              if (e.key === 'Escape') setSearching(false);
            }}
          />
          <button type="button" aria-label="Close search" onClick={() => setSearching(false)} className="absolute right-2 grid h-6 w-6 place-items-center rounded text-neutral-500 hover:text-neutral-900">
            <XMarkIcon className="h-4 w-4" aria-hidden />
          </button>
        </form>
      ) : (
        <button type="button" aria-label="Search" onClick={() => setSearching(true)} className={btn}>
          <MagnifyingGlassIcon className="h-5 w-5" aria-hidden />
        </button>
      )}

      <Link href={settingsPath} aria-label="Settings" className={btn}>
        <Cog6ToothIcon className="h-5 w-5" aria-hidden />
      </Link>

      <Link href={alertsPath} aria-label={openAlerts > 0 ? `${openAlerts} open alerts` : 'Alerts'} className={btn}>
        <BellIcon className="h-5 w-5" aria-hidden />
        {openAlerts > 0 ? (
          <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-semibold leading-none text-brand-700">
            {openAlerts}
          </span>
        ) : null}
      </Link>
    </div>
  );
}
