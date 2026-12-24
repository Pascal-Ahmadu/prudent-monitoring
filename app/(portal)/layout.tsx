import Link from 'next/link';
import { BellIcon } from '@heroicons/react/24/outline';
import { Logo } from '@/components/ui/logo';
import { logoutAction } from '@/app/(auth)/login/actions';
import { requireSession } from '@/lib/server/session';
import { getServices } from '@/lib/server/context';
import type { Role } from '@/lib/domain/types';
import { PortalNav, type NavItem } from './_components/PortalNav';
import { UserMenu } from './_components/UserMenu';

const ROLE_LABEL: Record<Role, string> = { prudent: 'Prudent', investor: 'Investor', investee: 'Investee' };

const NAV: Record<Role, NavItem[]> = {
  prudent: [
    { href: '/prudent', label: 'Dashboard', exact: true },
    { href: '/prudent/transactions', label: 'Transactions' },
    { href: '/prudent/alerts', label: 'Alerts' },
    { href: '/prudent/parties', label: 'Parties' },
    { href: '/prudent/audit', label: 'Audit log' },
  ],
  investor: [
    { href: '/investor', label: 'Portfolio', exact: true },
    { href: '/investor/alerts', label: 'Alerts' },
    { href: '/investor/market', label: 'Market' },
  ],
  investee: [
    { href: '/investee', label: 'Overview', exact: true },
    { href: '/investee/alerts', label: 'Risks' },
    { href: '/investee/access', label: 'Access' },
  ],
};

const ALERTS_PATH: Record<Role, string> = { prudent: '/prudent/alerts', investor: '/investor/alerts', investee: '/investee/alerts' };

/**
 * Portal shell per spec: 72px brand-700 header with white logotype, pill nav,
 * icon buttons and a 40px avatar; 1px brand-600 divider; white main with
 * 48px top / 96px bottom padding and 32px section gaps inside a 1280px
 * container with 32px gutters.
 *
 * The session is read here only for display; every page re-checks it with
 * requireSession(role) next to its data.
 */
export default async function PortalLayout({ children }: LayoutProps<'/'>) {
  const session = await requireSession();
  const { store, app } = await getServices();
  const user = await store.users.get(session.userId);
  const openAlerts = (await app.listAlerts(session)).filter((a) => a.status !== 'resolved').length;
  const items = NAV[session.role];

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="bg-brand-700 text-white">
        <div className="mx-auto flex h-[72px] w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-4">
            <Link href={items[0].href} aria-label="Prudent Monitoring home">
              <Logo tone="light" />
            </Link>
            <PortalNav items={items} />
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Link
                href={ALERTS_PATH[session.role]}
                aria-label={openAlerts > 0 ? `${openAlerts} open alerts` : 'Alerts'}
                className="relative grid h-10 w-10 place-items-center rounded-md text-brand-300 hover:bg-brand-600 hover:text-white"
              >
                <BellIcon className="h-5 w-5" aria-hidden />
                {openAlerts > 0 ? (
                  <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-semibold text-brand-700">
                    {openAlerts}
                  </span>
                ) : null}
              </Link>
            </div>
            <UserMenu name={user?.name ?? session.userId} email={user?.email ?? ''} roleLabel={ROLE_LABEL[session.role]} logout={logoutAction} />
          </div>
        </div>
        <div className="h-px bg-brand-600" aria-hidden />
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-8 lg:hidden">
          <PortalNav items={items} mobile />
        </div>
      </header>
      <main className="flex w-full flex-1 flex-col gap-8 pb-24 pt-12">{children}</main>
    </div>
  );
}
