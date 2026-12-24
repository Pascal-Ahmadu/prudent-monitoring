import Link from 'next/link';
import type { ComponentType, SVGProps } from 'react';
import { ArrowTrendingDownIcon, ArrowTrendingUpIcon, EllipsisHorizontalIcon } from '@heroicons/react/20/solid';

/**
 * KPI card per the "custom-card" spec: 150px tall, #FDFDFD on #DCDCDC with
 * 8px radius, 12/20/16 padding, 4px gaps. Top row: 32px icon in a 40px box
 * and a 32px overflow button; then a 14px semibold label (optionally with a
 * purple pill tag); then a 30/38 value and a 14px delta line with a 20px
 * trend icon in #10A957 or #FF5E5E.
 */
export function KpiCard({
  icon: Icon,
  label,
  value,
  change,
  changeLabel,
  tag,
  href,
  hrefLabel,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  /** Fraction; null shows "No prior data". */
  change: number | null;
  changeLabel?: string;
  tag?: string;
  href: string;
  hrefLabel: string;
}) {
  const up = change !== null && change >= 0;
  return (
    <div className="flex min-h-[150px] flex-1 flex-col gap-1 rounded-lg border border-[#DCDCDC] bg-[#FDFDFD] px-5 pb-4 pt-3">
      <div className="flex h-10 items-center justify-between gap-2">
        <span className="grid h-10 w-10 place-items-center rounded-lg p-1 text-[#292929]">
          <Icon className="h-8 w-8" aria-hidden />
        </span>
        <Link href={href} aria-label={hrefLabel} className="grid h-8 w-8 place-items-center rounded p-1 text-[#292929] hover:bg-neutral-100">
          <EllipsisHorizontalIcon className="h-6 w-6" aria-hidden />
        </Link>
      </div>
      <div className="flex h-5 items-center gap-1.5">
        <span className="text-sm font-semibold leading-5 text-[#292929]">{label}</span>
        {tag ? (
          <span className="inline-flex h-[18px] items-center gap-1 rounded-[80px] border border-[#8B5CF6] bg-[#F7F3FF] px-2 text-xs leading-[18px] text-[#8B5CF6]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6]" aria-hidden />
            {tag}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col">
        <span className="text-[30px] font-semibold leading-[38px] text-[#292929]">{value}</span>
        {change !== null ? (
          <span className={`inline-flex items-center gap-1 text-sm leading-5 ${up ? 'text-[#10A957]' : 'text-[#FF5E5E]'}`}>
            {up ? <ArrowTrendingUpIcon className="h-5 w-5" aria-hidden /> : <ArrowTrendingDownIcon className="h-5 w-5" aria-hidden />}
            {`${up ? '+' : ''}${(change * 100).toFixed(1)}%`}
            {changeLabel ? <span className="text-[#525252]"> {changeLabel}</span> : null}
          </span>
        ) : (
          <span className="text-sm leading-5 text-[#A3A3A3]">No prior data</span>
        )}
      </div>
    </div>
  );
}
