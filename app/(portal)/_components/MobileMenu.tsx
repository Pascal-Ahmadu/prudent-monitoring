'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowRightStartOnRectangleIcon, BellIcon, Bars3Icon, Cog6ToothIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { Avatar } from '@/components/ui/avatar';
import { ConfirmButton } from '@/components/ui/confirm';
import type { NavItem } from './PortalNav';

/**
 * Mobile header controls per spec: a 40px menu button (24px icon, brand-100)
 * that opens a full-height drawer holding the navigation, search, settings,
 * alerts and sign-out. Closes on route change, Escape or the backdrop.
 */
export function MobileMenu({
  items,
  name,
  email,
  roleLabel,
  searchPath,
  settingsPath,
  alertsPath,
  openAlerts,
  logout,
}: {
  items: NavItem[];
  name: string;
  email: string;
  roleLabel: string;
  searchPath: string;
  settingsPath: string;
  alertsPath: string;
  openAlerts: number;
  logout: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const isActive = (item: NavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen(true)}
        className="grid h-10 w-10 place-items-center rounded-lg p-2 text-brand-100 hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30"
      >
        <Bars3Icon className="h-6 w-6" aria-hidden />
      </button>

      {open ? (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu" id="mobile-menu">
          <button type="button" aria-label="Close menu" onClick={close} className="absolute inset-0 bg-neutral-900/40" />
          <div className="absolute inset-y-0 right-0 flex w-[300px] max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4">
              <div className="flex items-center gap-3">
                <Avatar name={name} size={36} />
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-neutral-900">{name}</span>
                  <span className="text-xs text-neutral-600">{roleLabel}</span>
                </div>
              </div>
              <button type="button" aria-label="Close menu" onClick={close} className="grid h-10 w-10 place-items-center rounded-lg text-neutral-600 hover:bg-neutral-100">
                <XMarkIcon className="h-6 w-6" aria-hidden />
              </button>
            </div>

            <form method="get" action={searchPath} role="search" className="border-b border-neutral-200 p-4">
              <label className="relative block">
                <span className="sr-only">Search transactions</span>
                <MagnifyingGlassIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" aria-hidden />
                <input
                  type="search"
                  name="q"
                  placeholder="Search"
                  className="h-11 w-full rounded-lg border border-neutral-300 bg-white py-2.5 pl-11 pr-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:border-brand-300 focus:outline-none focus:ring-4 focus:ring-brand-100"
                />
              </label>
            </form>

            <nav aria-label="Portal" className="flex flex-col gap-1 p-2">
              {items.map((item) => {
                const active = isActive(item);
                return (
                  <div key={item.href} className="flex flex-col gap-0.5">
                    <Link
                      href={item.href}
                      onClick={close}
                      aria-current={active ? 'page' : undefined}
                      className={`rounded-md px-3 py-2.5 text-base font-semibold ${active ? 'bg-brand-50 text-brand-700' : 'text-neutral-700 hover:bg-neutral-50'}`}
                    >
                      {item.label}
                    </Link>
                    {item.children && active
                      ? item.children.map((child) => (
                          <Link key={child.href} href={child.href} onClick={close} className="rounded-md py-2 pl-7 pr-3 text-sm font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900">
                            {child.label}
                          </Link>
                        ))
                      : null}
                  </div>
                );
              })}
            </nav>

            <div className="mt-auto flex flex-col gap-1 border-t border-neutral-200 p-2">
              <Link href={alertsPath} onClick={close} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
                <BellIcon className="h-5 w-5 text-neutral-500" aria-hidden />
                Alerts
                {openAlerts > 0 ? <span className="ml-auto rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">{openAlerts}</span> : null}
              </Link>
              <Link href={settingsPath} onClick={close} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
                <Cog6ToothIcon className="h-5 w-5 text-neutral-500" aria-hidden />
                Settings
              </Link>
              <ConfirmButton
                action={logout}
                title="Sign out?"
                description="You will be returned to the sign-in page. Anything you were editing on this page is not saved."
                confirmLabel="Sign out"
                icon={ArrowRightStartOnRectangleIcon}
                className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium text-neutral-700 hover:bg-neutral-50"
              >
                <ArrowRightStartOnRectangleIcon className="h-5 w-5 text-neutral-500" aria-hidden />
                Sign out
              </ConfirmButton>
              <p className="px-3 pb-1 pt-2 text-xs text-neutral-500">{email}</p>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
