import { redirect } from 'next/navigation';

/** The investor's transactions live on the dashboard; a typed-in list URL lands there rather than on a 404. */
export default function InvestorTransactions() {
  redirect('/investor');
}
