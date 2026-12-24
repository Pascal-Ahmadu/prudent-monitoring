import Link from 'next/link';
import { ChevronRightIcon } from '@heroicons/react/20/solid';
import { HomeIcon } from '@heroicons/react/24/outline';

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Breadcrumbs for every page: a home icon linking to the portal root, then
 * text sm medium crumbs separated by 16px chevrons; the last crumb is the
 * current page in brand-700 and is not a link. Replaces back arrows so the
 * whole path is one click away.
 */
export function Breadcrumbs({ home, items }: { home: { href: string; label: string }; items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-2 text-sm font-medium text-neutral-600">
        <li>
          <Link href={home.href} aria-label={home.label} className="grid h-5 w-5 place-items-center text-neutral-500 hover:text-neutral-900">
            <HomeIcon className="h-5 w-5" aria-hidden />
          </Link>
        </li>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-2">
              <ChevronRightIcon className="h-4 w-4 text-neutral-300" aria-hidden />
              {item.href && !last ? (
                <Link href={item.href} className="rounded hover:text-neutral-900">
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className={last ? 'rounded bg-brand-50 px-2 py-1 text-brand-700' : ''}>
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
