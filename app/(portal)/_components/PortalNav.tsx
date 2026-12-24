'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDownIcon } from '@heroicons/react/20/solid';

export interface SubNavItem {
  href: string;
  label: string;
  /** Query parameter that marks this item active, e.g. { view: 'reports' }. */
  match?: Record<string, string>;
}

export interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
  /** Submenu shown when the tab is clicked (tab gets a chevron). */
  children?: SubNavItem[];
}

/**
 * Header navigation as tab panels: each item spans the bar height with a
 * 2px underline indicator; the active tab is white with a white underline,
 * the rest brand-100 with no indicator. Text md semibold, 12px side padding,
 * 4px between tabs, as in the spec's nav items.
 *
 * An item with children renders as a button with a chevron; clicking it opens
 * a submenu below the tab (white panel, 8px radius, shadow-lg) listing the
 * children as 40px links. It closes on outside click, Escape or navigation.
 */
export function PortalNav({ items, mobile = false }: { items: NavItem[]; mobile?: boolean }) {
  const pathname = usePathname();
  const params = useSearchParams();
  // The open submenu is remembered together with the route it was opened on,
  // so navigating anywhere closes it without an effect.
  const routeKey = `${pathname}?${params.toString()}`;
  const [opened, setOpened] = useState<{ href: string; routeKey: string } | null>(null);
  const openHref = opened && opened.routeKey === routeKey ? opened.href : null;
  const setOpenHref = (href: string | null) => setOpened(href === null ? null : { href, routeKey });
  const navRef = useRef<HTMLElement>(null);
  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));

  // Close the submenu on Escape or a click outside the nav.
  useEffect(() => {
    if (openHref === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpened(null);
    };
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpened(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [openHref]);

  const tabClass = (active: boolean) =>
    `inline-flex shrink-0 items-center gap-1 border-b-2 px-3 text-base font-semibold transition-colors ${mobile ? 'h-12' : 'h-full'} ${
      active ? 'border-white text-white' : 'border-transparent text-brand-100 hover:border-brand-300 hover:text-white'
    }`;

  return (
    <nav ref={navRef} aria-label="Portal" role="tablist" className={mobile ? 'flex gap-1 overflow-x-auto' : 'hidden h-full items-stretch gap-1 lg:flex'}>
      {items.map((item) => {
        const active = isActive(item);
        if (!item.children) {
          return (
            <Link key={item.href} href={item.href} role="tab" aria-selected={active} aria-current={active ? 'page' : undefined} className={tabClass(active)}>
              {item.label}
            </Link>
          );
        }
        const open = openHref === item.href;
        return (
          <div key={item.href} className="relative flex items-stretch">
            <button
              type="button"
              role="tab"
              aria-selected={active}
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={() => setOpenHref(open ? null : item.href)}
              className={`${tabClass(active)} focus-visible:outline-none`}
            >
              {item.label}
              <ChevronDownIcon className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
            </button>
            {open ? (
              <ul role="menu" aria-label={item.label} className="absolute left-0 top-full z-40 mt-1 flex w-60 flex-col gap-0.5 rounded-lg border border-neutral-200 bg-white p-1.5 shadow-lg">
                {item.children.map((child) => {
                  const childActive = isSubItemActive(child, item.children!, pathname, params);
                  return (
                    <li key={child.href} role="none">
                      <Link
                        href={child.href}
                        role="menuitem"
                        aria-current={childActive ? 'page' : undefined}
                        className={`flex h-10 items-center rounded-md px-2.5 text-sm font-medium transition-colors ${
                          childActive ? 'bg-brand-50 text-brand-700' : 'text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900'
                        }`}
                      >
                        {child.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

/**
 * A child with `match` is active when those query params are present; one
 * without it is the default view, active when no sibling's params are set.
 */
export function isSubItemActive(item: SubNavItem, siblings: SubNavItem[], pathname: string, params: URLSearchParams): boolean {
  const [path] = item.href.split('?');
  if (pathname !== path) return false;
  if (item.match) return Object.entries(item.match).every(([k, v]) => params.get(k) === v);
  const matchKeys = new Set(siblings.flatMap((i) => Object.keys(i.match ?? {})));
  return [...matchKeys].every((k) => !params.has(k));
}
