'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRightStartOnRectangleIcon } from '@heroicons/react/20/solid';
import { Avatar } from '@/components/ui/avatar';
import { ConfirmButton } from '@/components/ui/confirm';

/** Avatar dropdown per spec (40px round). Holds the sign-out form; closes on outside click or Escape. */
export function UserMenu({ name, roleLabel, email, logout }: { name: string; roleLabel: string; email: string; logout: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${name}`}
        onClick={() => setOpen((v) => !v)}
        className="rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30"
      >
        <Avatar name={name} tone="light" />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 top-12 z-30 w-64 rounded-lg border border-neutral-200 bg-white py-1 shadow-lg">
          <div className="border-b border-neutral-200 px-4 py-3">
            <p className="text-sm font-semibold text-neutral-900">{name}</p>
            <p className="text-sm text-neutral-600">{email}</p>
            <p className="mt-1 inline-block rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{roleLabel}</p>
          </div>
          <ConfirmButton
            action={logout}
            title="Sign out?"
            description="You will be returned to the sign-in page. Anything you were editing on this page is not saved."
            confirmLabel="Sign out"
            icon={ArrowRightStartOnRectangleIcon}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-neutral-700 hover:bg-neutral-50"
          >
            <ArrowRightStartOnRectangleIcon className="h-4 w-4 text-neutral-500" aria-hidden />
            Sign out
          </ConfirmButton>
        </div>
      ) : null}
    </div>
  );
}
