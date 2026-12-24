'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
}

/**
 * Header navigation per spec: items are 40px tall, px-3 py-2, rounded 6px,
 * text md semibold; the active item sits on brand-600 in white, the rest in
 * brand-100 on the brand-700 bar. 4px between items.
 */
export function PortalNav({ items, mobile = false }: { items: NavItem[]; mobile?: boolean }) {
  const pathname = usePathname();
  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  return (
    <nav aria-label="Portal" className={mobile ? 'flex gap-1 overflow-x-auto py-2' : 'hidden items-center gap-1 lg:flex'}>
      {items.map((item) => {
        const active = isActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex h-10 shrink-0 items-center rounded-md px-3 py-2 text-base font-semibold transition-colors ${
              active ? 'bg-brand-600 text-white' : 'text-brand-100 hover:bg-brand-600/60 hover:text-white'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
