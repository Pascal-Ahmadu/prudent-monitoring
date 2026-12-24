'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { ArrowDownIcon, ArrowUpIcon, ArrowsUpDownIcon } from '@heroicons/react/20/solid';

export type SortDir = 'asc' | 'desc';

/**
 * Clickable column header that sorts the table through the URL: the first
 * click sorts ascending, the next flips it, and the page resets to 1. Every
 * other query value is kept, so filters, tabs and search survive a sort.
 * The active column shows an up/down arrow; the rest a faint up-down glyph.
 */
export function SortHeader({ columnKey, children, align = 'left' }: { columnKey: string; children: ReactNode; align?: 'left' | 'right' }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const activeKey = params.get('sort');
  const dir: SortDir = params.get('dir') === 'desc' ? 'desc' : 'asc';
  const active = activeKey === columnKey;
  const nextDir: SortDir = active && dir === 'asc' ? 'desc' : 'asc';

  const next = new URLSearchParams(params.toString());
  next.set('sort', columnKey);
  next.set('dir', nextDir);
  next.delete('page');
  const href = `${pathname}?${next.toString()}`;

  const Icon = active ? (dir === 'asc' ? ArrowUpIcon : ArrowDownIcon) : ArrowsUpDownIcon;
  return (
    <Link
      href={href}
      scroll={false}
      aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
      aria-label={`Sort by ${typeof children === 'string' ? children : columnKey}, ${nextDir === 'asc' ? 'ascending' : 'descending'}`}
      className={`group inline-flex items-center gap-1 rounded hover:text-neutral-900 ${align === 'right' ? 'flex-row-reverse' : ''} ${active ? 'text-neutral-900' : ''}`}
    >
      {children}
      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-neutral-700' : 'text-neutral-400 group-hover:text-neutral-600'}`} aria-hidden />
    </Link>
  );
}
