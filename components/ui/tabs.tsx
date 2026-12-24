import Link from 'next/link';

export interface TabItem {
  href: string;
  label: string;
  active: boolean;
  count?: number;
}

/**
 * Horizontal tabs per spec: 38px tall on a 1px neutral-200 divider, 16px
 * between tabs, each tab 4px side padding and 16px bottom padding, text sm
 * semibold; the active tab is brand-700 with a 2px brand-700 bottom border,
 * the rest neutral-500 with no border. Rendered as links so the URL is the
 * state and the server does the filtering.
 */
export function Tabs({ items, label }: { items: TabItem[]; label: string }) {
  return (
    <nav aria-label={label} className="border-b border-neutral-200">
      <ul role="tablist" className="-mb-px flex items-end gap-4 overflow-x-auto">
        {items.map((t) => (
          <li key={t.href} role="presentation" className="shrink-0">
            <Link
              href={t.href}
              role="tab"
              aria-selected={t.active}
              aria-current={t.active ? 'page' : undefined}
              className={`flex h-[38px] items-start gap-2 border-b-2 px-1 pb-4 text-sm font-semibold leading-5 transition-colors ${
                t.active ? 'border-brand-700 text-brand-700' : 'border-transparent text-neutral-500 hover:border-neutral-300 hover:text-neutral-700'
              }`}
            >
              {t.label}
              {t.count !== undefined ? (
                <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-medium ${t.active ? 'bg-brand-50 text-brand-700' : 'bg-neutral-100 text-neutral-700'}`}>
                  {t.count}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
