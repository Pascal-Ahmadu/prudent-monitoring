'use client';

import { useEffect } from 'react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { Button, ButtonLink } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';

/**
 * Error boundary for anything that throws while rendering. The message never
 * includes the error text (it could carry internal detail); the digest is
 * shown so a support request can be matched to the server log.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(JSON.stringify({ event: 'page.error', digest: error.digest, message: error.message }));
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-neutral-50 px-4 py-16 text-center">
      <Logo height={40} />
      <div className="flex flex-col items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-full border-8 border-red-50 bg-red-100 text-red-600" aria-hidden>
          <ExclamationTriangleIcon className="h-6 w-6" />
        </span>
        <h1 className="text-[30px] font-semibold leading-[38px] text-neutral-900">Something went wrong</h1>
        <p className="max-w-md text-base text-neutral-600">The page could not be loaded. Nothing you submitted was lost unless you saw a confirmation that it was saved.</p>
        {error.digest ? <p className="text-xs text-neutral-500">Reference {error.digest}</p> : null}
      </div>
      <div className="flex items-center gap-3">
        <Button type="button" size="md" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/" variant="secondary" size="md">
          Back to my portal
        </ButtonLink>
      </div>
    </main>
  );
}
