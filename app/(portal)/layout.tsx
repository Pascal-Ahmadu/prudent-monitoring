import Link from 'next/link';
import { Suspense } from 'react';
import { Logo, LogoMark } from '@/components/ui/logo';
import { logoutAction } from '@/app/(auth)/login/actions';
import { runRiskCheckAction } from '@/app/(portal)/prudent/actions';
import { requireSession } from '@/lib/server/session';
import { getServices } from '@/lib/server/context';
import type { Role } from '@/lib/domain/types';
import { RULE_LABEL } from '@/lib/utils/format';
import { HeaderActions } from './_components/HeaderActions';
import { MobileMenu } from './_components/MobileMenu';
import { PortalNav, type NavItem } from './_components/PortalNav';
import { UserMenu } from './_components/UserMenu';

const ROLE_LABEL: Record<Role, string> = { prudent: 'Prudent', investor: 'Investor', investee: 'Investee' };

const NAV: Record<Role, NavItem[]> = {
  prudent: [
    { href: '/prudent', label: 'Dashboard', exact: true },
    {
      href: '/prudent/transactions',
      label: 'Transactions',
      children: [
        { href: '/prudent/transactions', label: 'Transactions' },
        { href: '/prudent/transactions?view=reports', label: 'Monitoring reports', match: { view: 'reports' } },
        { href: '/prudent/transactions?view=repayments', label: 'Repayments', match: { view: 'repayments' } },
      ],
    },
    { href: '/prudent/alerts', label: 'Alerts' },
    {
      href: '/prudent/parties',
      label: 'Parties',
      children: [
        { href: '/prudent/parties/investees', label: 'Investees' },
        { href: '/prudent/parties/investors', label: 'Investors' },
      ],
    },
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
 * Portal shell.
 * Desktop (lg+): brand-700 bar (spec 72px, raised 50% to 108px on request,
 * sticky) with white logotype, tab-panel nav, icon actions and a 40px avatar;
 * 1px brand-600 divider; main with 48px top / 96px bottom padding.
 * Mobile: 64px brand-700 bar (12/8/12/16 padding, shadow-sm) with the mark
 * only and a 40px menu button opening a drawer; main with 32px top / 48px
 * bottom padding. Sections keep 32px gaps on both.
 *
 * The session is read here only for display; every page re-checks it with
 * requireSession(role) next to its data.
 */
export default async function PortalLayout({ children }: LayoutProps<'/'>) {
  const session = await requireSession();
  const { store, app } = await getServices();
  const user = await store.users.get(session.userId);
  const [alerts, views] = await Promise.all([app.listAlerts(session), app.listTransactions(session)]);
  const investeeOf = new Map(views.map((v) => [v.transaction.id, v.investee.name]));
  const unresolved = alerts.filter((a) => a.status !== 'resolved').sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const openAlerts = unresolved.length;
  const notifications = unresolved.slice(0, 8).map((a) => ({
    id: a.id,
    title: RULE_LABEL[a.rule] ?? a.rule,
    message: a.message,
    subject: investeeOf.get(a.transactionId) ?? a.transactionId,
    severity: a.severity,
    status: a.status as 'open' | 'acknowledged',
    at: a.createdAt,
    href: `/${session.role}/transactions/${a.transactionId}`,
  }));
  const items = NAV[session.role];
  const name = user?.name ?? session.userId;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="sticky top-0 z-30 bg-brand-700 text-white">
        {/* Desktop bar */}
        <div className="mx-auto hidden h-[108px] w-full max-w-[1280px] items-center justify-between gap-4 px-8 lg:flex">
          <div className="flex h-full min-w-0 items-stretch gap-4">
            <Link href={items[0].href} aria-label="Prudent Monitoring home" className="flex items-center">
              <Logo tone="light" height={48} />
            </Link>
            <Suspense fallback={null}>
              <PortalNav items={items} />
            </Suspense>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <HeaderActions
              searchPath={items[0].href}
              settingsPath="/settings"
              alertsPath={ALERTS_PATH[session.role]}
              openAlerts={openAlerts}
              notifications={notifications}
              quickAction={
                session.role === 'prudent'
                  ? {
                      label: 'Run risk check',
                      confirmText: 'Refreshes commodity prices and the exchange rate, then runs every risk rule across all transactions: the same pass the six-hourly schedule runs. New alerts are raised immediately and investors and investees will see them.',
                      action: runRiskCheckAction,
                    }
                  : undefined
              }
            />
            <UserMenu name={name} email={user?.email ?? ''} roleLabel={ROLE_LABEL[session.role]} logout={logoutAction} />
          </div>
        </div>

        {/* Mobile bar */}
        <div className="flex h-16 items-center justify-between py-3 pl-4 pr-2 shadow-sm lg:hidden">
          <Link href={items[0].href} aria-label="Prudent Monitoring home" className="flex items-center">
            <LogoMark tone="light" size={32} />
          </Link>
          <MobileMenu
            items={items}
            name={name}
            email={user?.email ?? ''}
            roleLabel={ROLE_LABEL[session.role]}
            searchPath={items[0].href}
            settingsPath="/settings"
            alertsPath={ALERTS_PATH[session.role]}
            openAlerts={openAlerts}
            logout={logoutAction}
          />
        </div>
        <div className="hidden h-px bg-brand-600 lg:block" aria-hidden />
      </header>
      <main className="flex w-full flex-1 flex-col gap-8 pb-12 pt-8 lg:pb-24 lg:pt-12">{children}</main>
    </div>
  );
}
