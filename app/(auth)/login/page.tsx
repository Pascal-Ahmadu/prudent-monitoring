import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Logo } from '@/components/ui/logo';
import { getSession, homeFor } from '@/lib/server/session';
import { LoginForm } from './_components/LoginForm';

export const metadata: Metadata = { title: 'Sign in' };

const SUPPORT_EMAIL = 'help@prudent.test';

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(homeFor(session.role));

  return (
    <main className="flex min-h-screen w-full flex-col lg:flex-row">
      {/* Form column: header / centred content / footer, per spec */}
      <section className="flex min-h-screen flex-1 flex-col justify-between lg:min-h-0">
        <header className="p-8">
          <Logo />
        </header>

        <div className="mx-auto flex w-full max-w-[360px] flex-col gap-8 px-4 sm:px-0">
          <div className="flex flex-col gap-3">
            <h1 className="text-[30px] font-semibold leading-[38px] text-neutral-900">Sign in</h1>
            <p className="text-base text-neutral-600">Monitor the transactions you finance, operate or verify.</p>
          </div>
          <LoginForm />
        </div>

        <footer className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 p-8 text-sm text-neutral-600">
          <span className="whitespace-nowrap">© Prudent Monitoring {new Date().getFullYear()}</span>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex items-center gap-2 hover:text-neutral-900">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-neutral-500">
              <path d="M3 7l9 6 9-6M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {SUPPORT_EMAIL}
          </a>
        </footer>
      </section>

      {/* Visual column: rounded-left panel with statement, hidden below lg */}
      <section
        aria-hidden
        className="relative hidden flex-1 overflow-hidden lg:block lg:rounded-l-[80px]"
        style={{
          backgroundImage:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.25) 80%), radial-gradient(120% 80% at 80% 10%, #9e77ed 0%, #6941c6 45%, #42307d 100%)',
        }}
      >
        <svg className="absolute inset-0 h-full w-full opacity-[0.12]" aria-hidden>
          <defs>
            <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M48 0H0V48" fill="none" stroke="white" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>

        <div className="absolute inset-x-14 bottom-14 flex flex-col gap-6 text-white">
          <p className="text-[36px] font-medium leading-[44px] tracking-[-0.02em]">
            Independent eyes on every tonne financed, from procurement to repayment.
          </p>
          <div className="flex flex-col gap-3">
            <p className="text-[30px] font-semibold leading-[38px]">Prudent Monitoring</p>
            <div className="flex flex-col gap-0.5">
              <p className="text-lg font-semibold leading-7">Transaction monitoring and portfolio intelligence</p>
              <p className="text-base font-medium">Agriculture · Commodities trading · Mining · General commerce</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
