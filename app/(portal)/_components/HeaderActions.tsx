'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { BoltIcon, Cog6ToothIcon, MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { ConfirmButton } from '@/components/ui/confirm';
import { NotificationsMenu, type Notification } from './NotificationsMenu';
import { ActionFeedback } from '@/components/ui/action-feedback';
import type { ActionState } from '@/lib/server/actions';

export interface QuickAction {
  label: string;
  /** What the confirmation explains before the action runs. */
  confirmText: string;
  /** Server action run once confirmed; its result is toasted. */
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
}

/**
 * Header "Actions" group per spec: an optional 151px quick-action button
 * (brand-50 background, brand-700 text sm semibold, 20px "zap" icon, 16px
 * before the icon group), then three 40×40 icon buttons (padding 10, radius
 * 6, 20px brand-300 icons) with 4px gaps: search, settings, bell. Search
 * expands an inline field that submits to the role's list page.
 */
export function HeaderActions({
  searchPath,
  settingsPath,
  alertsPath,
  openAlerts,
  notifications = [],
  quickAction,
}: {
  searchPath: string;
  settingsPath: string;
  alertsPath: string;
  openAlerts: number;
  /** Unresolved alerts for the bell dropdown, newest first. */
  notifications?: Notification[];
  quickAction?: QuickAction;
}) {
  const [searching, setSearching] = useState(false);
  const noop = async (prev: ActionState) => prev;
  const [quickState, quickDispatch, quickPending] = useActionState<ActionState, FormData>(quickAction?.action ?? noop, {});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searching) inputRef.current?.focus();
  }, [searching]);

  void openAlerts;
  const btn = 'relative grid h-10 w-10 place-items-center rounded-md p-2.5 text-brand-300 transition-colors hover:bg-brand-600 hover:text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30';

  return (
    <div className="flex shrink-0 items-center gap-4">
      <ActionFeedback state={quickState} pending={quickPending} successTitle="Risk check complete" />
      {/* The open search takes the quick action's room so the nav never gets squeezed. */}
      {quickAction && !searching ? (
        <ConfirmButton
          action={quickDispatch}
          title={`${quickAction.label}?`}
          description={quickAction.confirmText}
          confirmLabel={quickAction.label}
          icon={BoltIcon}
          className="inline-flex h-10 min-w-[151px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-brand-50 bg-brand-50 px-4 text-sm font-semibold text-brand-700 shadow-xs transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30 disabled:opacity-60"
        >
          <BoltIcon className="h-5 w-5" aria-hidden />
          {quickPending ? 'Running…' : quickAction.label}
        </ConfirmButton>
      ) : null}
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
              className="h-10 w-56 rounded-md border border-brand-500 bg-white pl-10 pr-9 text-sm text-neutral-900 placeholder:text-neutral-500 focus:outline-none focus:ring-4 focus:ring-white/30"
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

        <NotificationsMenu items={notifications} alertsPath={alertsPath} buttonClassName={btn} />
      </div>
    </div>
  );
}
