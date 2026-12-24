import type { Metadata } from 'next';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { FormSection } from '@/components/ui/form-card';
import { getServices } from '@/lib/server/context';
import { homeFor, requireSession } from '@/lib/server/session';
import { ChangePasswordForm } from './_components/ChangePasswordForm';
import { ProfileForm } from './_components/ProfileForm';
import { AddUserModal } from '@/app/(portal)/prudent/parties/_components/AddUserModal';

export const metadata: Metadata = { title: 'Settings' };

const ROLE_LABEL = { prudent: 'Prudent staff', investor: 'Investor', investee: 'Investee' } as const;

/**
 * Settings per the desktop form spec: a neutral-50 main area holding
 * 640px-wide sections (header + form card), 32px apart. Personal info and
 * password are editable; the account's role and organisation are shown
 * read-only since Prudent controls access.
 */
export default async function SettingsPage() {
  const session = await requireSession();
  const { store } = await getServices();
  const user = await store.users.get(session.userId);
  const party = session.partyId
    ? session.role === 'investor'
      ? await store.investors.get(session.partyId)
      : await store.investees.get(session.partyId)
    : null;
  const [firstName = '', ...rest] = (user?.name ?? '').split(/\s+/).filter(Boolean);
  const lastName = rest.join(' ');

  return (
    <div className="-mb-12 -mt-8 flex flex-1 flex-col gap-8 bg-neutral-50 pb-12 pt-8 lg:-mb-24 lg:-mt-12 lg:pb-24 lg:pt-12">
      <Container>
        <Breadcrumbs home={{ href: homeFor(session.role), label: 'Home' }} items={[{ label: 'Settings' }]} />
      </Container>

      <Container>
        <FormSection title="Personal info" description="Update your name and the email you sign in with.">
          <ProfileForm firstName={firstName} lastName={lastName} email={user?.email ?? ''} />
        </FormSection>
      </Container>

      <Container>
        <FormSection title="Access" description="Granted by Prudent. Contact your relationship manager to change it.">
          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-3 rounded-xl bg-white p-6 shadow-sm ring-1 ring-neutral-200/60">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-neutral-700">Role</span>
              <Badge tone="brand">{ROLE_LABEL[session.role]}</Badge>
            </div>
            {party ? (
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-neutral-700">Organisation</span>
                <span className="text-sm text-neutral-900">{party.name}</span>
              </div>
            ) : null}
            {session.role === 'prudent' ? (
              <div className="flex items-center justify-between gap-4 border-t border-neutral-200 pt-3">
                <span className="flex flex-col">
                  <span className="text-sm font-medium text-neutral-700">Prudent colleagues</span>
                  <span className="text-xs text-neutral-500">Give a colleague full monitoring access.</span>
                </span>
                <AddUserModal role="prudent" label="Invite colleague" />
              </div>
            ) : null}
          </div>
        </FormSection>
      </Container>

      <Container>
        <FormSection title="Password" description="Choose a new password for this account. You stay signed in on this device.">
          <ChangePasswordForm />
        </FormSection>
      </Container>
    </div>
  );
}
