import { Logo } from '@/components/ui/logo';
import { logoutAction } from '@/app/(auth)/login/actions';
import { requireSession } from '@/lib/server/session';
import { getServices } from '@/lib/server/context';
import type { Role } from '@/lib/domain/types';
import { PortalNav, type NavItem } from './_components/PortalNav';

const ROLE_LABEL: Record<Role, string> = { prudent: 'Prudent', investor: 'Investor', investee: 'Investee' };

const NAV: Record<Role, NavItem[]> = {
  prudent: [
    { href: '/prudent', label: 'Overview', icon: 'home', exact: true },
    { href: '/prudent/transactions', label: 'Transactions', icon: 'transactions' },
    { href: '/prudent/alerts', label: 'Alerts', icon: 'alerts' },
    { href: '/prudent/parties', label: 'Investees & investors', icon: 'parties' },
    { href: '/prudent/audit', label: 'Audit log', icon: 'audit' },
  ],
  investor: [
    { href: '/investor', label: 'Portfolio', icon: 'home', exact: true },
    { href: '/investor/alerts', label: 'Alerts', icon: 'alerts' },
    { href: '/investor/market', label: 'Market prices', icon: 'market' },
  ],
  investee: [
    { href: '/investee', label: 'Overview', icon: 'home', exact: true },
    { href: '/investee/alerts', label: 'Risks & recommendations', icon: 'alerts' },
    { href: '/investee/access', label: 'Who has access', icon: 'access' },
  ],
};

/**
 * Shared portal chrome. The session is read here only for display; every page
 * re-checks it with requireSession(role) next to its data (auth guide: layouts
 * do not re-render on navigation).
 */
export default async function PortalLayout({ children }: LayoutProps<'/'>) {
  const session = await requireSession();
  const { store } = await getServices();
  const user = await store.users.get(session.userId);

  return (
    <div className="flex min-h-screen flex-col bg-neutral-50">
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Logo />
            <PortalNav items={NAV[session.role]} />
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden items-center text-sm text-neutral-600 sm:inline-flex">
              {user?.name ?? session.userId}
              <span className="ml-2 rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{ROLE_LABEL[session.role]}</span>
            </span>
            <form action={logoutAction}>
              <button type="submit" className="text-sm font-semibold text-neutral-700 hover:text-neutral-900">
                Sign out
              </button>
            </form>
          </div>
        </div>
        <div className="border-t border-neutral-200 md:hidden">
          <div className="mx-auto max-w-7xl px-2">
            <PortalNav items={NAV[session.role]} mobile />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
