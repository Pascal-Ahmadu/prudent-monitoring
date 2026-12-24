import { redirect } from 'next/navigation';
import { getSession, homeFor } from '@/lib/server/session';

/** The root has no content of its own: send people to their portal or to sign in. */
export default async function Home() {
  const session = await getSession();
  redirect(session ? homeFor(session.role) : '/login');
}
