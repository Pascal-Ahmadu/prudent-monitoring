/**
 * The transactions list's URL state, shared by the page, the filter row and
 * the CSV export so "what you see is what you download". Everything is a
 * plain query parameter; multi-value filters repeat the key.
 */

import type { TransactionView } from '@/lib/app/contract';
import { nairaToKobo } from '@/lib/utils/money';

export type ListView = 'transactions' | 'reports' | 'repayments';
export const VIEWS: ListView[] = ['transactions', 'reports', 'repayments'];

export interface ListQuery {
  view: ListView;
  q: string;
  from: string;
  to: string;
  /** Multi-select filters (OR within, AND across). */
  investee: string[];
  investor: string[];
  commodity: string[];
  alerts: 'all' | 'open' | 'clear';
  /** Capital deployed range, in naira as typed. */
  min: string;
  max: string;
  /** Status tab inside the current view; '' is "All". */
  tab: string;
  page: number;
}

export type Search = Record<string, string | string[] | undefined>;

export const DEFAULT_QUERY: ListQuery = { view: 'transactions', q: '', from: '', to: '', investee: [], investor: [], commodity: [], alerts: 'all', min: '', max: '', tab: '', page: 1 };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? [v] : [])
    .flatMap((x) => x.split(','))
    .map((x) => x.trim())
    .filter(Boolean);
const isoDate = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const numberish = (v: string) => (v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 ? v : '');

export function parseListQuery(sp: Search): ListQuery {
  const rawView = first(sp.view);
  const alerts = first(sp.alerts);
  return {
    view: VIEWS.includes(rawView as ListView) ? (rawView as ListView) : 'transactions',
    q: first(sp.q).trim(),
    from: isoDate(first(sp.from)),
    to: isoDate(first(sp.to)),
    investee: many(sp.investee),
    investor: many(sp.investor),
    commodity: many(sp.commodity),
    alerts: alerts === 'open' || alerts === 'clear' ? alerts : 'all',
    min: numberish(first(sp.min)),
    max: numberish(first(sp.max)),
    tab: first(sp.tab),
    page: Math.max(1, Number.parseInt(first(sp.page) || '1', 10) || 1),
  };
}

/** Query → URL; defaults are omitted so the canonical list is a clean path. */
export function listHref(basePath: string, q: Partial<ListQuery>): string {
  const full = { ...DEFAULT_QUERY, ...q };
  const p = new URLSearchParams();
  if (full.view !== 'transactions') p.set('view', full.view);
  if (full.q) p.set('q', full.q);
  if (full.from) p.set('from', full.from);
  if (full.to) p.set('to', full.to);
  for (const v of full.investee) p.append('investee', v);
  for (const v of full.investor) p.append('investor', v);
  for (const v of full.commodity) p.append('commodity', v);
  if (full.alerts !== 'all') p.set('alerts', full.alerts);
  if (full.min) p.set('min', full.min);
  if (full.max) p.set('max', full.max);
  if (full.tab) p.set('tab', full.tab);
  if (full.page > 1) p.set('page', String(full.page));
  const qs = p.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Single-valued query entries, for hidden inputs that carry state through a GET form. */
export function carried(query: ListQuery, except: (keyof ListQuery)[]): Record<string, string> {
  const entries: [keyof ListQuery, string][] = [
    ['view', query.view === 'transactions' ? '' : query.view],
    ['q', query.q],
    ['from', query.from],
    ['to', query.to],
    ['alerts', query.alerts === 'all' ? '' : query.alerts],
    ['min', query.min],
    ['max', query.max],
    ['tab', query.tab],
  ];
  const out: Record<string, string> = {};
  for (const [k, v] of entries) if (v && !except.includes(k)) out[k] = v;
  // Multi-value keys are carried comma-joined (parseListQuery splits them again).
  for (const k of ['investee', 'investor', 'commodity'] as const) if (!except.includes(k) && query[k].length) out[k] = query[k].join(',');
  return out;
}

/** Transaction-level filters that apply to every view (the date range applies per view). */
export function matchesTransaction(query: ListQuery, v: TransactionView): boolean {
  const q = query.q.toLowerCase();
  if (query.investee.length && !query.investee.includes(v.transaction.investeeId)) return false;
  if (query.investor.length && !query.investor.includes(v.transaction.investorId)) return false;
  if (query.commodity.length && !query.commodity.includes(v.transaction.commodity)) return false;
  const open = v.alerts.some((a) => a.status !== 'resolved');
  if (query.alerts === 'open' && !open) return false;
  if (query.alerts === 'clear' && open) return false;
  if (query.min && v.transaction.capitalDeployedKobo < nairaToKobo(Number(query.min))) return false;
  if (query.max && v.transaction.capitalDeployedKobo > nairaToKobo(Number(query.max))) return false;
  if (q && !`${v.investee.name} ${v.investor.name} ${v.transaction.sector} ${v.transaction.commodity}`.toLowerCase().includes(q)) return false;
  return true;
}

/** Inclusive day-range check on an ISO date or timestamp. */
export const inRange = (iso: string, from: string, to: string) => {
  const day = iso.slice(0, 10);
  return (!from || day >= from) && (!to || day <= to);
};
