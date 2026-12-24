import Link from 'next/link';
import type { ReactNode } from 'react';
import { EllipsisVerticalIcon } from '@heroicons/react/20/solid';
import { SortHeader } from './SortHeader';
import type { SortValue } from './sort';

export interface ListColumn {
  key: string;
  header: ReactNode;
  align?: 'left' | 'right';
  /** Fixed width class for the column, e.g. 'w-[436px]'. */
  className?: string;
  /** Every column sorts by default (clickable arrows); set false for columns with nothing to sort on. */
  sortable?: boolean;
}

export interface ListRow {
  id: string;
  /** Accessible name used by the row checkbox and the overflow link. */
  name: string;
  /** Where the trailing more-vertical button goes. */
  href: string;
  cells: ReactNode[];
  /** Per-column values the page sorts on (see components/portal/sort.ts). */
  sortValues?: Record<string, SortValue>;
}

/**
 * Table card per spec: white card, 12px radius, neutral-200 border and
 * shadow-sm. 68px header (20/24/19 padding) with text-lg medium title and a
 * 20px more-vertical icon, then a divider; 44px header cells on neutral-50
 * (12/24 padding, text xs medium neutral-600) with a 20px checkbox in the
 * first cell; 72px body rows (16/24 padding) with text sm medium + text sm
 * regular supporting text; a 64px footer with pagination. Column headers
 * are clickable sort arrows (SortHeader) that set sort/dir in the URL; the
 * page sorts its rows with applySort before paging.
 *
 * The first column always carries the row checkbox, the last an overflow
 * link to the row's page.
 */
export function ListTableCard({
  title,
  columns,
  rows,
  empty,
  page,
  pageCount,
  total,
  totalLabel,
  hrefForPage,
  menuHref,
  rowMenu = true,
}: {
  title: string;
  columns: ListColumn[];
  rows: ListRow[];
  empty: ReactNode;
  page: number;
  pageCount: number;
  total: number;
  /** Singular noun for the footer count, e.g. "transaction", or [singular, plural] for irregular ones. */
  totalLabel: string | [string, string];
  hrefForPage: (page: number) => string;
  /** Where the card's more-vertical button goes. */
  menuHref?: string;
  /** Trailing per-row overflow link; off when rows carry their own controls. */
  rowMenu?: boolean;
}) {
  const alignClass = (c: ListColumn) => (c.align === 'right' ? 'text-right' : 'text-left');

  return (
    <section className="relative -mx-4 overflow-hidden border-y border-neutral-200 bg-white shadow-sm sm:mx-0 sm:rounded-xl sm:border">
      <header className="flex h-[68px] items-center justify-between gap-4 px-6 pb-[19px] pt-5">
        <h2 className="truncate text-lg font-medium leading-7 text-neutral-900">{title}</h2>
        {menuHref ? (
          <Link href={menuHref} aria-label={`${title} options`} className="grid h-5 w-5 place-items-center text-neutral-400 hover:text-neutral-700">
            <EllipsisVerticalIcon className="h-5 w-5" aria-hidden />
          </Link>
        ) : (
          <span className="grid h-5 w-5 place-items-center text-neutral-400" aria-hidden>
            <EllipsisVerticalIcon className="h-5 w-5" />
          </span>
        )}
      </header>
      <div className="h-px bg-neutral-200" aria-hidden />

      {/* relative: sr-only descendants are positioned absolutely and must be clipped by the scroll area, not the page. */}
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse">
          <thead>
            <tr className="h-11 border-b border-neutral-200 bg-neutral-50 text-xs font-medium leading-[18px] text-neutral-600">
              {columns.map((c, i) => (
                <th key={c.key} scope="col" className={`px-6 py-3 ${alignClass(c)} ${c.className ?? ''}`}>
                  <span className={`flex items-center gap-3 ${c.align === 'right' ? 'justify-end' : ''}`}>
                    {i === 0 ? <input type="checkbox" aria-label="Select all rows" className="h-5 w-5 rounded-md border-neutral-300 text-brand-600 focus:ring-brand-100" /> : null}
                    {c.sortable === false ? (
                      <span className="flex items-center gap-1">{c.header}</span>
                    ) : (
                      <SortHeader columnKey={c.key} align={c.align}>
                        {c.header}
                      </SortHeader>
                    )}
                  </span>
                </th>
              ))}
              {rowMenu ? (
                <th scope="col" className="w-[72px] px-6 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (rowMenu ? 1 : 0)} className="px-6 py-4">
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="h-[72px] border-b border-neutral-200 last:border-b-0 hover:bg-neutral-50">
                  {r.cells.map((cell, i) => {
                    const c = columns[i];
                    return (
                      <td key={c?.key ?? i} className={`px-6 py-4 text-sm leading-5 ${c ? alignClass(c) : ''}`}>
                        {i === 0 ? (
                          <span className="flex items-center gap-3">
                            <input type="checkbox" aria-label={`Select ${r.name}`} className="h-5 w-5 rounded-md border-neutral-300 text-brand-600 focus:ring-brand-100" />
                            {cell}
                          </span>
                        ) : (
                          cell
                        )}
                      </td>
                    );
                  })}
                  {rowMenu ? (
                    <td className="px-6 py-4 text-right">
                      <Link href={r.href} aria-label={`Open ${r.name}`} className="inline-grid h-8 w-8 place-items-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700">
                        <EllipsisVerticalIcon className="h-5 w-5" aria-hidden />
                      </Link>
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <nav aria-label="Pagination" className="flex h-16 items-center justify-between border-t border-neutral-200 px-6">
        <PageLink href={hrefForPage(page - 1)} disabled={page <= 1}>
          Previous
        </PageLink>
        <span className="text-sm text-neutral-700">
          Page {page} of {Math.max(1, pageCount)}
          <span className="text-neutral-500">
            {' '}
            · {total} {Array.isArray(totalLabel) ? (total === 1 ? totalLabel[0] : totalLabel[1]) : `${totalLabel}${total === 1 ? '' : 's'}`}
          </span>
        </span>
        <PageLink href={hrefForPage(page + 1)} disabled={page >= pageCount}>
          Next
        </PageLink>
      </nav>
    </section>
  );
}

/** Two-line cell: text sm medium neutral-900 over text sm regular neutral-600. */
export function TextWithSupport({ text, support, href }: { text: ReactNode; support?: ReactNode; href?: string }) {
  return (
    <span className="flex min-w-0 flex-col">
      {href ? (
        <Link href={href} className="truncate font-medium text-neutral-900 hover:underline">
          {text}
        </Link>
      ) : (
        <span className="truncate font-medium text-neutral-900">{text}</span>
      )}
      {support !== undefined ? <span className="truncate text-neutral-600">{support}</span> : null}
    </span>
  );
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: string }) {
  const cls = 'inline-flex h-9 items-center rounded-lg border border-neutral-300 bg-white px-3.5 text-sm font-semibold text-neutral-700 shadow-xs';
  if (disabled) {
    return (
      <span aria-disabled className={`${cls} cursor-not-allowed opacity-50`}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={`${cls} hover:bg-neutral-50`}>
      {children}
    </Link>
  );
}
