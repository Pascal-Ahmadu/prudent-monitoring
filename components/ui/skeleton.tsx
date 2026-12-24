import { Container } from './container';

/** Grey pulsing block; the building block of every loading state. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-md bg-neutral-100 ${className}`} />;
}

export function SkeletonText({ lines = 2, className = '' }: { lines?: number; className?: string }) {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-3.5 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

/** Mirrors the KPI card: icon box, label, value, delta line. */
export function SkeletonKpi() {
  return (
    <div className="flex min-h-[150px] flex-col gap-3 rounded-lg border border-[#DCDCDC] bg-[#FDFDFD] px-5 pb-4 pt-3">
      <Skeleton className="h-10 w-10 rounded-lg" />
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-8 w-20" />
      <Skeleton className="h-3.5 w-32" />
    </div>
  );
}

/** Mirrors a chart or dashboard card: header with title and description, then a body. */
export function SkeletonCard({ bodyHeight = 'h-64', className = '' }: { bodyHeight?: string; className?: string }) {
  return (
    <div className={`flex w-full flex-col rounded-lg border border-[#DCDCDC] bg-[#FDFDFD] ${className}`}>
      <div className="flex flex-col gap-2 border-b border-[#DCDCDC] px-5 py-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-3.5 w-72 max-w-full" />
      </div>
      <div className="p-5">
        <Skeleton className={`w-full ${bodyHeight}`} />
      </div>
    </div>
  );
}

/** Mirrors the list table card: header, column row, N rows with an avatar and two text lines. */
export function SkeletonTable({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex h-[68px] items-center justify-between px-6">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-5 w-5" />
      </div>
      <div className="flex h-11 items-center gap-6 border-y border-neutral-200 bg-neutral-50 px-6">
        {Array.from({ length: columns }, (_, i) => (
          <Skeleton key={i} className={`h-3 ${i === 0 ? 'w-40' : 'w-20'}`} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-[72px] items-center gap-6 border-b border-neutral-200 px-6 last:border-b-0">
          <div className="flex w-64 items-center gap-3">
            <Skeleton className="h-5 w-5 rounded-md" />
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          {Array.from({ length: columns - 1 }, (_, j) => (
            <Skeleton key={j} className="h-3.5 w-24" />
          ))}
        </div>
      ))}
      <div className="flex h-16 items-center justify-between px-6">
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-9 w-16" />
      </div>
    </div>
  );
}

/** Page header: breadcrumb, title, supporting text, two action buttons, optional tabs. */
export function SkeletonPageHeader({ tabs = 0, actions = 2 }: { tabs?: number; actions?: number }) {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-4 w-56" />
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="flex gap-3">
          {Array.from({ length: actions }, (_, i) => (
            <Skeleton key={i} className="h-10 w-36 rounded-lg" />
          ))}
        </div>
      </div>
      {tabs > 0 ? (
        <div className="flex gap-4 border-b border-neutral-200 pb-4">
          {Array.from({ length: tabs }, (_, i) => (
            <Skeleton key={i} className="h-4 w-20" />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The whole dashboard shape: greeting, four KPIs, three 282/910 rows, a table. */
export function SkeletonDashboard() {
  return (
    <>
      <Container>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-80" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
      </Container>
      <Container>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonKpi />
          <SkeletonKpi />
          <SkeletonKpi />
          <SkeletonKpi />
        </div>
      </Container>
      {[0, 1, 2].map((i) => (
        <Container key={i}>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
            <SkeletonCard className="lg:w-[282px] lg:shrink-0" bodyHeight="h-56" />
            <SkeletonCard className="flex-1" bodyHeight="h-56" />
          </div>
        </Container>
      ))}
      <Container>
        <SkeletonTable rows={3} columns={6} />
      </Container>
    </>
  );
}

/** The list page shape: header with tabs, search row, table card. */
export function SkeletonListPage({ tabs = 4, rows = 5 }: { tabs?: number; rows?: number }) {
  return (
    <>
      <Container>
        <SkeletonPageHeader tabs={tabs} />
      </Container>
      <Container>
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-11 w-full max-w-[400px] rounded-lg" />
            <div className="flex gap-3">
              <Skeleton className="h-10 w-60 rounded-lg" />
              <Skeleton className="h-10 w-24 rounded-lg" />
            </div>
          </div>
          <SkeletonTable rows={rows} />
        </div>
      </Container>
    </>
  );
}

/** Settings shape: three 640px form sections. */
export function SkeletonForms({ sections = 3 }: { sections?: number }) {
  return (
    <div className="-mb-12 -mt-8 flex flex-1 flex-col gap-8 bg-neutral-50 pb-12 pt-8 lg:-mb-24 lg:-mt-12 lg:pb-24 lg:pt-12">
      {Array.from({ length: sections }, (_, i) => (
        <Container key={i}>
          <div className="mx-auto flex w-full max-w-[640px] flex-col gap-6">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-3.5 w-80 max-w-full" />
            </div>
            <div className="flex flex-col gap-6 rounded-xl bg-white p-6 shadow-sm ring-1 ring-neutral-200/60">
              <div className="grid grid-cols-2 gap-6">
                <Skeleton className="h-11 w-full rounded-lg" />
                <Skeleton className="h-11 w-full rounded-lg" />
              </div>
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-28 w-full rounded-lg" />
            </div>
          </div>
        </Container>
      ))}
    </div>
  );
}
