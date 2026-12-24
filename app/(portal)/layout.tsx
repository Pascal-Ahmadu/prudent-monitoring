import { Logo } from '@/components/ui/logo';
import { logoutAction } from '@/app/(auth)/login/actions';
import { requireSession } from '@/lib/server/session';
import { getServices } from '@/lib/server/context';

const ROLE_LABEL = { prudent: 'Prudent', investor: 'Investor', investee: 'Investee' } as const;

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
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-neutral-600 sm:inline">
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
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
