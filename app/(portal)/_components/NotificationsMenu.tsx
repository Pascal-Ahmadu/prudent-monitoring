'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BellIcon } from '@heroicons/react/24/outline';

export interface Notification {
  id: string;
  title: string;
  message: string;
  /** Who it is about, e.g. the investee. */
  subject: string;
  severity: 'low' | 'medium' | 'high';
  status: 'open' | 'acknowledged';
  /** ISO 8601 */
  at: string;
  href: string;
}

const DOT: Record<Notification['severity'], string> = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-neutral-400' };

function ago(iso: string, now: number): string {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days}d ago`;
}

/**
 * Bell button with a count badge that opens a notifications dropdown: a
 * 360px white panel (8px radius, neutral-200 border, shadow-lg) listing the
 * unresolved alerts newest first, each with a severity dot, title, message,
 * subject and age, and a footer link to the alerts page. Closes on a
 * choice, Escape, outside click or navigation.
 */
export function NotificationsMenu({ items, alertsPath, buttonClassName }: { items: Notification[]; alertsPath: string; buttonClassName: string }) {
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;
  const rootRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpenedOn(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenedOn(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const count = items.length;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={count > 0 ? `${count} open alerts` : 'Notifications'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setNow(Date.now());
          setOpenedOn(open ? null : pathname);
        }}
        className={`${buttonClassName} ${open ? 'bg-brand-600 text-white' : ''}`}
      >
        <BellIcon className="h-5 w-5" aria-hidden />
        {count > 0 ? (
          <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-semibold leading-none text-brand-700">{count}</span>
        ) : null}
      </button>

      {open ? (
        <div role="dialog" aria-label="Notifications" className="absolute right-0 top-full z-40 mt-2 w-[360px] overflow-hidden rounded-lg border border-neutral-200 bg-white text-neutral-900 shadow-lg">
          <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
            <span className="text-sm font-semibold">Notifications</span>
            <span className="text-xs text-neutral-500">{count === 0 ? 'All clear' : `${count} open`}</span>
          </div>
          {count === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-neutral-600">No open alerts. The rules engine will raise one here when something needs attention.</p>
          ) : (
            <ul className="max-h-[420px] overflow-y-auto">
              {items.map((n) => (
                <li key={n.id} className="border-b border-neutral-100 last:border-b-0">
                  <Link href={n.href} onClick={() => setOpenedOn(null)} className="flex gap-3 px-4 py-3 hover:bg-neutral-50">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[n.severity]}`} aria-hidden />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-neutral-900">{n.title}</span>
                        <span className="shrink-0 text-xs text-neutral-500">{ago(n.at, now)}</span>
                      </span>
                      <span className="line-clamp-2 text-sm text-neutral-600">{n.message}</span>
                      <span className="text-xs text-neutral-500">
                        {n.subject}
                        {n.status === 'acknowledged' ? ' · Acknowledged' : ''}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-neutral-200 px-4 py-3">
            <Link href={alertsPath} onClick={() => setOpenedOn(null)} className="text-sm font-semibold text-brand-700 hover:text-brand-800">
              View all alerts
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
