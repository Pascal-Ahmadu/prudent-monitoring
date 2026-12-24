import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PaperClipIcon } from '@heroicons/react/20/solid';
import { BanknotesIcon, BellAlertIcon, ChartBarIcon, DocumentTextIcon, ScaleIcon } from '@heroicons/react/24/outline';
import { NotFoundError } from '@/lib/app/contract';
import type { ReportEvent } from '@/lib/domain/types';
import { ChartCard } from '@/components/charts/ChartCard';
import { CHART_COLORS } from '@/components/charts/palette';
import { AlertList } from '@/components/portal/AlertList';
import { CardShell } from '@/components/portal/CardShell';
import { ListTableCard, TextWithSupport, type ListColumn, type ListRow } from '@/components/portal/ListTableCard';
import { MarketPricePanel } from '@/components/portal/MarketPricePanel';
import { MilestoneList } from '@/components/portal/MilestoneList';
import { RecommendationList } from '@/components/portal/RecommendationList';
import { RepaymentList } from '@/components/portal/RepaymentList';
import { applySort } from '@/components/portal/sort';
import { Badge, toneFor } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { KpiCard } from '@/components/ui/kpi-card';
import { monthsEndingAt } from '@/lib/domain/market-series';
import { capitalTimelineForMonths, monthLabel, monthOverMonth } from '@/lib/domain/timeline';
import { getServices } from '@/lib/server/context';
import { requireSession } from '@/lib/server/session';
import { COMMODITY_LABEL, formatBytes, formatDate, formatDateTime, formatPercent, formatVolume, titleCase } from '@/lib/utils/format';
import { formatNairaCompact, koboToMillions } from '@/lib/utils/money';
import { MilestoneActions } from './_components/MilestoneActions';
import { ReportRowActions } from './_components/ReportRowActions';
import { TransactionActions } from './_components/TransactionActions';
import { NARROW, ROW, WIDE } from '@/components/portal/layout';

export const metadata: Metadata = { title: 'Transaction' };

const MONTHS_SHOWN = 6;

/**
 * Prudent's working view of one transaction, in the dashboard's rows:
 *   header: investee, parties, dates, actions (reassign, milestone, repayment, draft report)
 *   KPI row: deployed, outstanding, verified procurement, market exposure
 *   Milestones | Capital flows for this transaction
 *   Open alerts | Repayments
 *   Reports table with the draft → verified → published lifecycle and evidence
 *   Market price | Recommendations
 */
export default async function TransactionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession('prudent');
  const { id } = await params;
  const sp = await searchParams;
  const { app, store, blobs } = await getServices();
  let view;
  try {
    view = await app.getTransaction(session, id);
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const [investors, histories] = await Promise.all([store.investors.all(), Promise.all(view.reports.map((r) => app.getReportHistory(session, r.id).then((h) => [r.id, h] as const)))]);
  const history = new Map<string, ReportEvent[]>(histories);

  const t = view.transaction;
  const m = view.metrics;
  const today = new Date().toISOString().slice(0, 10);
  const months = monthsEndingAt(new Date().toISOString(), MONTHS_SHOWN);
  const timeline = capitalTimelineForMonths([t], view.repayments, months);
  const openAlerts = view.alerts.filter((a) => a.status !== 'resolved');
  const dev = m.procurementDeviation;
  const short = dev !== null && dev > t.deviationThreshold;
  const exposure = m.priceExposure;


  // Reports table
  const columns: ListColumn[] = [
    { key: 'report', header: 'Report', sortable: true },
    { key: 'status', header: 'Status' },
    { key: 'volume', header: 'Verified volume' },
    { key: 'evidence', header: 'Evidence' },
    { key: 'dates', header: 'Timeline' },
    { key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right', sortable: false },
  ];
  const rows: ListRow[] = applySort(
    view.reports.map((r) => {
      const files = view.evidence.filter((e) => e.reportId === r.id);
      const events = history.get(r.id) ?? [];
      return {
        id: r.id,
        name: r.title,
        href: '#',
        sortValues: { report: r.title, status: r.status, volume: r.verifiedActualVolume, evidence: files.length, dates: r.publishedAt ?? r.verifiedAt ?? r.createdAt },
        cells: [
          <span key="r" className="flex min-w-[260px] max-w-[380px] flex-col gap-0.5">
            <span className="font-medium text-neutral-900">
              {r.title}
              {r.version > 1 ? <span className="ml-2 text-xs font-normal text-neutral-500">v{r.version}</span> : null}
            </span>
            <span className="line-clamp-2 text-neutral-600">{r.narrative}</span>
            {r.observedMetrics.length > 0 ? (
              <span className="mt-1 flex flex-wrap gap-1.5">
                {r.observedMetrics.map((o) => (
                  <span key={o.label} className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">
                    <span className="font-medium">{o.label}</span> {o.value}
                  </span>
                ))}
              </span>
            ) : null}
          </span>,
          <Badge key="s" tone={toneFor.reportStatus[r.status]}>
            {titleCase(r.status)}
          </Badge>,
          <TextWithSupport key="v" text={formatVolume(r.verifiedActualVolume, t.volumeUnit)} support={r.verifiedActualVolume === null ? 'Not recorded' : `of ${formatVolume(t.expectedVolume, t.volumeUnit)} expected`} />,
          files.length === 0 ? (
            <span key="e" className="text-neutral-500">
              None
            </span>
          ) : (
            <ul key="e" className="flex max-w-[220px] flex-col gap-1">
              {files.map((f) => (
                <li key={f.id}>
                  <a href={`/evidence/${f.id}`} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 text-brand-700 hover:underline">
                    <PaperClipIcon className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="truncate">{f.fileName}</span>
                    <span className="shrink-0 text-xs text-neutral-500">{formatBytes(f.sizeBytes)}</span>
                  </a>
                </li>
              ))}
            </ul>
          ),
          <span key="d" className="flex min-w-[180px] flex-col text-xs text-neutral-600">
            <span>Created {formatDate(r.createdAt)}</span>
            {r.verifiedAt ? <span>Verified {formatDate(r.verifiedAt)}</span> : null}
            {r.publishedAt ? <span className="text-neutral-900">Published {formatDate(r.publishedAt)}</span> : null}
            {events
              .filter((ev) => ev.type === 'amended')
              .map((ev) => (
                <span key={ev.id}>
                  Amended {formatDate(ev.at)}
                  {ev.note ? `: ${ev.note}` : ''}
                </span>
              ))}
          </span>,
          <ReportRowActions key="a" report={r} transactionId={t.id} volumeUnit={t.volumeUnit} uploadsEnabled={blobs !== null} />,
        ],
      };
    }),
    sp,
  );

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
          <Breadcrumbs home={{ href: '/prudent', label: 'Dashboard' }} items={[{ label: 'Transactions', href: '/prudent/transactions' }, { label: view.investee.name }]} />
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">{view.investee.name}</h1>
                <Badge tone="brand">{COMMODITY_LABEL[t.commodity] ?? t.commodity}</Badge>
                {openAlerts.length > 0 ? <Badge tone={openAlerts.some((a) => a.severity === 'high') ? 'error' : 'warning'}>{openAlerts.length} open alert{openAlerts.length === 1 ? '' : 's'}</Badge> : <Badge tone="success">No open alerts</Badge>}
              </div>
              <p className="text-base text-neutral-600">
                {view.investee.sector} · financed by {view.investor.name} · {formatDate(t.startDate)} to {formatDate(t.endDate)}
              </p>
            </div>
            <TransactionActions transactionId={t.id} investors={investors.map((i) => ({ value: i.id, label: i.name }))} currentInvestorId={t.investorId} volumeUnit={t.volumeUnit} expectedVolume={t.expectedVolume} />
          </div>
        </div>
      </Container>

      <Container>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard icon={BanknotesIcon} label="Capital deployed" value={formatNairaCompact(t.capitalDeployedKobo)} change={null} href="#repayments" hrefLabel="View repayments" />
          <KpiCard icon={ChartBarIcon} label="Outstanding" value={formatNairaCompact(m.outstandingPrincipalKobo)} change={monthOverMonth(timeline, 'outstandingKobo')} changeLabel="vs last month" href="#repayments" hrefLabel="View repayments" />
          <KpiCard
            icon={ScaleIcon}
            label="Verified procurement"
            tag={dev === null ? undefined : short ? `${formatPercent(dev)} short` : 'On target'}
            value={formatVolume(m.verifiedActualVolume, t.volumeUnit)}
            change={null}
            href="#reports"
            hrefLabel="View reports"
          />
          <KpiCard
            icon={BellAlertIcon}
            label="Price exposure"
            tag={view.marketPrice?.isSimulated ? 'Simulated price' : undefined}
            value={exposure === null ? 'No quote' : `${exposure > 0 ? '+' : ''}${formatPercent(exposure)}`}
            change={null}
            href="#market"
            hrefLabel="View market price"
          />
        </div>
      </Container>

      <Container>
        <div className={ROW}>
          <CardShell title="Milestones" description="The agreed timeline. Overdue steps raise an alert on the scheduled check." className={NARROW}>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <MilestoneList milestones={view.milestones} today={today} renderActions={(ms) => (ms.status === 'done' ? null : <MilestoneActions milestoneId={ms.id} transactionId={t.id} title={ms.title} />)} />
            </div>
          </CardShell>
          <div className={WIDE}>
            <ChartCard
              title="Capital flows"
              description="Capital deployed, principal repaid and outstanding exposure on this transaction, month by month."
              labels={months.map(monthLabel)}
              format="naira-millions"
              stats={[
                { key: 'deployed', label: 'Deployed', value: formatNairaCompact(t.capitalDeployedKobo), change: null },
                { key: 'repaid', label: 'Repaid', value: formatNairaCompact(m.totalRepaidKobo), change: monthOverMonth(timeline, 'repaidKobo'), changeLabel: 'vs last month' },
                { key: 'outstanding', label: 'Outstanding', value: formatNairaCompact(m.outstandingPrincipalKobo), change: monthOverMonth(timeline, 'outstandingKobo'), changeLabel: 'vs last month' },
              ]}
              series={[
                { key: 'deployed', label: 'Deployed', color: CHART_COLORS[0], values: timeline.map((p) => koboToMillions(p.deployedKobo)) },
                { key: 'repaid', label: 'Repaid', color: CHART_COLORS[1], values: timeline.map((p) => koboToMillions(p.repaidKobo)) },
                { key: 'outstanding', label: 'Outstanding', color: CHART_COLORS[2], values: timeline.map((p) => koboToMillions(p.outstandingKobo)) },
              ]}
            />
          </div>
        </div>
      </Container>

      <Container>
        <div className={ROW} id="repayments">
          <CardShell
            title="Open alerts"
            description="Unresolved risks on this transaction."
            className={NARROW}
            action={
              openAlerts.length > 0 ? (
                <ButtonLink href={`/prudent/alerts?q=${encodeURIComponent(view.investee.name)}`} variant="link">
                  Triage
                </ButtonLink>
              ) : undefined
            }
          >
            <div className="min-h-0 flex-1 overflow-y-auto">
              <AlertList alerts={openAlerts} recommendations={view.recommendations} emptyTitle="No open alerts" />
            </div>
          </CardShell>
          <div className={WIDE}>
            <CardShell title="Repayments" description="Principal received, with the balance after each one." className="flex-1">
              <RepaymentList repayments={view.repayments} capitalDeployedKobo={t.capitalDeployedKobo} />
            </CardShell>
          </div>
        </div>
      </Container>

      <Container>
        <div id="reports">
          <ListTableCard
            title="Monitoring reports"
            columns={columns}
            rows={rows}
            empty={<EmptyState icon={DocumentTextIcon} title="No reports yet" description="Draft a report after a site visit. Verify it, then publish to share it with the investor and investee." />}
            page={1}
            pageCount={1}
            total={rows.length}
            totalLabel="report"
            hrefForPage={() => '#reports'}
            rowMenu={false}
          />
        </div>
      </Container>

      <Container>
        <div className={ROW} id="market">
          <div className={NARROW}>
            <MarketPricePanel commodity={t.commodity} price={view.marketPrice} unit={t.volumeUnit} />
          </div>
          <div className={WIDE}>
            <CardShell title="Recommendations" description="What Prudent has told the investor to do, newest first. Recorded from the Alerts page." className="flex-1">
              <RecommendationList recommendations={view.recommendations} alerts={view.alerts} />
            </CardShell>
          </div>
        </div>
      </Container>

      <Container>
        <p className="text-xs text-neutral-500">
          Transaction {t.id} · threshold {formatPercent(t.deviationThreshold)} · procurement price {formatNairaCompact(t.procurementPricePerUnitKobo)} per {t.volumeUnit} · projected selling price {formatNairaCompact(t.projectedSellingPricePerUnitKobo)} per {t.volumeUnit}
          {view.marketPrice ? ` · market quote ${formatDateTime(view.marketPrice.fetchedAt)}` : ''}
        </p>
      </Container>
    </>
  );
}
