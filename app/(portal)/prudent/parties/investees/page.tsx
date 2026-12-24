import type { Metadata } from 'next';
import { PartiesList } from '../_components/PartiesList';

export const metadata: Metadata = { title: 'Investees' };

export default function InvesteesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PartiesList kind="investees" searchParams={searchParams} />;
}
