import type { Metadata } from 'next';
import { PartiesList } from '../_components/PartiesList';

export const metadata: Metadata = { title: 'Investors' };

export default function InvestorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PartiesList kind="investors" searchParams={searchParams} />;
}
