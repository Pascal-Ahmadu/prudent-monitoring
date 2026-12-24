import type { Metadata } from 'next';
import { Avatar } from '@/components/ui/avatar';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Container } from '@/components/ui/container';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { ChangePasswordForm } from './_components/ChangePasswordForm';

export const metadata: Metadata = { title: 'Settings' };

const ROLE_LABEL = { prudent: 'Prudent staff', investor: 'Investor', investee: 'Investee' } as const;

/** Account settings reached from the header's settings button. Layout is provisional until a spec arrives. */
export default async function SettingsPage() {
  const session = await requireSession();
  const { store } = await getServices();
  const user = await store.users.get(session.userId);
  const party = session.partyId
    ? session.role === 'investor'
      ? await store.investors.get(session.partyId)
      : await store.investees.get(session.partyId)
    : null;

  return (
    <Container className="flex flex-col gap-8">
      <h1 className="text-[30px] font-semibold leading-[38px] text-neutral-900">Settings</h1>

      <Card>
        <CardHeader title="Account" description="Who you are signed in as." />
        <CardBody className="flex items-center gap-4">
          <Avatar name={user?.name ?? session.userId} size={56} />
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            <dt className="text-neutral-500">Name</dt>
            <dd className="text-neutral-900">{user?.name}</dd>
            <dt className="text-neutral-500">Email</dt>
            <dd className="text-neutral-900">{user?.email}</dd>
            <dt className="text-neutral-500">Role</dt>
            <dd className="text-neutral-900">{ROLE_LABEL[session.role]}</dd>
            {party ? (
              <>
                <dt className="text-neutral-500">Organisation</dt>
                <dd className="text-neutral-900">{party.name}</dd>
              </>
            ) : null}
          </dl>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Password" description="Choose a new password for this account." />
        <CardBody>
          <ChangePasswordForm />
        </CardBody>
      </Card>
    </Container>
  );
}
