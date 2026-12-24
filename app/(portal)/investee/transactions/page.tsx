import { redirect } from 'next/navigation';

/** The investee's transactions live on the dashboard; a typed-in list URL lands there rather than on a 404. */
export default function InvesteeTransactions() {
  redirect('/investee');
}
