import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { EnvelopeIcon } from '@heroicons/react/24/outline';
import { Logo, LogoMark } from '@/components/ui/logo';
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
      {/* Mobile spec: 48px/16px padding, logomark only, 24px title, no footer. Desktop spec: header / centred 360px / footer. */}
      <section className="flex min-h-screen flex-1 flex-col gap-8 px-4 py-12 lg:min-h-0 lg:justify-between lg:gap-0 lg:p-0">
        <header className="hidden lg:block lg:p-8">
          <Logo height={40} />
        </header>

        <div className="mx-auto flex w-full max-w-[360px] flex-col gap-8">
          <div className="flex flex-col gap-6">
            <LogoMark size={40} className="lg:hidden" />
            <div className="flex flex-col gap-2 lg:gap-3">
              <h1 className="text-2xl font-semibold leading-8 text-neutral-900 lg:text-[30px] lg:leading-[38px]">Sign in</h1>
              <p className="text-base text-neutral-600">Monitor the transactions you finance, operate or verify.</p>
            </div>
          </div>
          <LoginForm />
          <p className="flex justify-center gap-1 text-sm text-neutral-600 lg:hidden">
            Need access?
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-brand-700">
              Contact Prudent
            </a>
          </p>
        </div>

        <footer className="hidden flex-wrap items-end justify-between gap-x-4 gap-y-2 p-8 text-sm text-neutral-600 lg:flex">
          <span className="whitespace-nowrap">© Prudent Monitoring {new Date().getFullYear()}</span>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex items-center gap-2 hover:text-neutral-900">
            <EnvelopeIcon className="h-4 w-4 text-neutral-500" aria-hidden />
            {SUPPORT_EMAIL}
          </a>
        </footer>
      </section>

      {/* Visual column: rounded-left panel with statement, hidden below lg */}
      <section
        aria-hidden
        className="relative hidden flex-1 overflow-hidden bg-brand-900 bg-cover bg-center lg:block lg:rounded-l-[80px]"
        style={{
          // Spec: linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.1) 79%) over the photo.
          // Slightly stronger at the foot so the white statement stays legible on the field.
          backgroundImage:
            'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.1) 55%, rgba(0,0,0,0.55) 100%), url(/images/login-panel.jpg)',
        }}
      >
        <div className="absolute inset-x-14 bottom-14 flex flex-col gap-6 text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.35)]">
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
