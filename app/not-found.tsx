import Link from 'next/link';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { Logo } from '@/components/ui/logo';
import { ButtonLink } from '@/components/ui/button';
import { getSession, homeFor } from '@/lib/server/session';

/**
 * 404 page. Out-of-scope reads deliberately land here (a party never learns
 * whether another party's record exists), so the copy stays neutral: it
 * neither confirms nor denies that the thing was ever there.
 */
export default async function NotFound() {
  const session = await getSession();
  const home = session ? homeFor(session.role) : '/login';
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-neutral-50 px-4 py-16 text-center">
      <Logo height={40} />
      <div className="flex flex-col items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-full border-8 border-brand-50 bg-brand-100 text-brand-600" aria-hidden>
          <MagnifyingGlassIcon className="h-6 w-6" />
        </span>
        <h1 className="text-[30px] font-semibold leading-[38px] text-neutral-900">Nothing here</h1>
        <p className="max-w-md text-base text-neutral-600">
          The page does not exist or is not part of what your account can see. Check the link, or go back to your portal.
        </p>
      </div>
      <div className="flex items-center gap-3">
        <ButtonLink href={home} size="md">
          {session ? 'Back to my portal' : 'Sign in'}
        </ButtonLink>
        {session ? (
          <Link href="/settings" className="text-sm font-semibold text-neutral-600 hover:text-neutral-900">
            Settings
          </Link>
        ) : null}
      </div>
    </main>
  );
}
