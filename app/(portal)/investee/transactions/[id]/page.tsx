import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NotFoundError, type TransactionView } from '@/lib/app/contract';
import { TransactionReadOnly } from '@/components/portal/TransactionReadOnly';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';

export const metadata: Metadata = { title: 'Transaction' };

/** Read-only transaction view; the app layer scopes it, so anything outside this investee's deals is a 404. */
export default async function InvesteeTransaction({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession('investee');
  const { id } = await params;
  const { app } = await getServices();
  let view: TransactionView;
  try {
    view = await app.getTransaction(session, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  return <TransactionReadOnly view={view} backHref="/investee" backLabel="Overview" counterparty="investor" alertsHref="/investee/alerts" sp={await searchParams} />;
}
