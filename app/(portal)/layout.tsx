import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { logoutAction } from '@/app/(auth)/login/actions';
import { requireSession } from '@/lib/server/session';
import { getServices } from '@/lib/server/context';
import type { Role } from '@/lib/domain/types';
import { HeaderActions } from './_components/HeaderActions';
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
 * Portal shell per spec: brand-700 header (spec 72px, raised 50% to 108px on
 * request, fixed to the top while scrolling) with white logotype, pill nav,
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
      {/* Fixed to the top while scrolling; bar height is the spec's 72px raised by 50% to 108px. */}
      <header className="sticky top-0 z-30 bg-brand-700 text-white">
        <div className="mx-auto flex h-[108px] w-full max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex h-full items-stretch gap-4">
            <Link href={items[0].href} aria-label="Prudent Monitoring home" className="flex items-center">
              <Logo tone="light" height={48} />
            </Link>
            <PortalNav items={items} />
          </div>
          <div className="flex items-center gap-4">
            <HeaderActions searchPath={items[0].href} settingsPath="/settings" alertsPath={ALERTS_PATH[session.role]} openAlerts={openAlerts} />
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
