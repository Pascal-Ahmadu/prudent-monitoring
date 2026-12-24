import { redirect } from 'next/navigation';

/** "Parties" is a section; investees and investors are its two pages. */
export default function PartiesPage() {
  redirect('/prudent/parties/investees');
}
