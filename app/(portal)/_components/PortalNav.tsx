'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
}

/**
 * Header navigation as tab panels: each item spans the bar height with a
 * 2px underline indicator; the active tab is white with a white underline,
 * the rest brand-100 with no indicator. Text md semibold, 12px side padding,
 * 4px between tabs, as in the spec's nav items.
 */
export function PortalNav({ items, mobile = false }: { items: NavItem[]; mobile?: boolean }) {
  const pathname = usePathname();
  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  return (
    <nav aria-label="Portal" role="tablist" className={mobile ? 'flex gap-1 overflow-x-auto' : 'hidden h-full items-stretch gap-1 lg:flex'}>
      {items.map((item) => {
        const active = isActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            role="tab"
            aria-selected={active}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex shrink-0 items-center border-b-2 px-3 text-base font-semibold transition-colors ${
              mobile ? 'h-12' : 'h-full'
            } ${active ? 'border-white text-white' : 'border-transparent text-brand-100 hover:border-brand-300 hover:text-white'}`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
