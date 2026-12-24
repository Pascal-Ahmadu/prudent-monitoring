import { PaperClipIcon } from '@heroicons/react/20/solid';
import { BanknotesIcon, BellAlertIcon, ChartBarIcon, DocumentTextIcon, ScaleIcon } from '@heroicons/react/24/outline';
import type { TransactionView } from '@/lib/app/contract';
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
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Container } from '@/components/ui/container';
import { EmptyState } from '@/components/ui/empty-state';
import { KpiCard } from '@/components/ui/kpi-card';
import { monthsEndingAt } from '@/lib/domain/market-series';
import { capitalTimelineForMonths, monthLabel, monthOverMonth } from '@/lib/domain/timeline';
import { COMMODITY_LABEL, formatBytes, formatDate, formatPercent, formatVolume } from '@/lib/utils/format';
import { formatNairaCompact, koboToMillions } from '@/lib/utils/money';
import { NARROW, ROW, WIDE } from '@/components/portal/layout';

const MONTHS_SHOWN = 6;

/**
 * The investor's and investee's view of one transaction: the same rows as
 * Prudent's page with every write control removed. The view it receives is
 * already scoped by the app layer, so only published reports and their
 * evidence are present.
 */
export function TransactionReadOnly({
  view,
  backHref,
  backLabel,
  counterparty,
  alertsHref,
  sp = {},
}: {
  view: TransactionView;
  backHref: string;
  backLabel: string;
  /** Which party to name in the header: an investor sees the investee, an investee sees the investor. */
  counterparty: 'investee' | 'investor';
  alertsHref: string;
  sp?: Record<string, string | string[] | undefined>;
}) {
  const t = view.transaction;
  const m = view.metrics;
  const today = new Date().toISOString().slice(0, 10);
  const months = monthsEndingAt(new Date().toISOString(), MONTHS_SHOWN);
  const timeline = capitalTimelineForMonths([t], view.repayments, months);
  const openAlerts = view.alerts.filter((a) => a.status !== 'resolved');
  const dev = m.procurementDeviation;
  const short = dev !== null && dev > t.deviationThreshold;
  // The page is always titled by the investee whose deal it is; the subtitle names the other side from the viewer's seat.
  const party = view.investee;
  const other = view.investor;


  const columns: ListColumn[] = [
    { key: 'report', header: 'Report', sortable: true },
    { key: 'volume', header: 'Verified volume' },
    { key: 'evidence', header: 'Evidence' },
    { key: 'published', header: 'Published' },
  ];
  const rows: ListRow[] = applySort(
    view.reports.map((r) => {
      const files = view.evidence.filter((e) => e.reportId === r.id);
      return {
        id: r.id,
        name: r.title,
        href: '#',
        sortValues: { report: r.title, volume: r.verifiedActualVolume, evidence: files.length, published: r.publishedAt },
        cells: [
          <span key="r" className="flex min-w-[280px] max-w-[460px] flex-col gap-0.5">
            <span className="font-medium text-neutral-900">
              {r.title}
              {r.version > 1 ? <span className="ml-2 text-xs font-normal text-neutral-500">v{r.version}</span> : null}
            </span>
            <span className="whitespace-normal text-neutral-600">{r.narrative}</span>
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
          <span key="p" className="whitespace-nowrap text-neutral-600">
            {formatDate(r.publishedAt)}
          </span>,
        ],
      };
    }),
    sp,
  );

  return (
    <>
      <Container>
        <div className="flex flex-col gap-6">
          <Breadcrumbs home={{ href: backHref, label: backLabel }} items={[{ label: 'Transactions' }, { label: party.name }]} />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold leading-8 text-neutral-900 sm:text-[30px] sm:leading-[38px]">{party.name}</h1>
              <Badge tone="brand">{COMMODITY_LABEL[t.commodity] ?? t.commodity}</Badge>
              {openAlerts.length > 0 ? <Badge tone={openAlerts.some((a) => a.severity === 'high') ? 'error' : 'warning'}>{openAlerts.length} open alert{openAlerts.length === 1 ? '' : 's'}</Badge> : <Badge tone="success">No open alerts</Badge>}
            </div>
            <p className="text-base text-neutral-600">
              {counterparty === 'investee' ? `${view.investee.sector} · financed by you` : `${view.investee.sector} · financed by ${other.name}`} · {formatDate(t.startDate)} to {formatDate(t.endDate)} · monitored by Prudent
            </p>
          </div>
        </div>
      </Container>

      <Container>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard icon={BanknotesIcon} label="Capital deployed" value={formatNairaCompact(t.capitalDeployedKobo)} change={null} href="#repayments" hrefLabel="View repayments" />
          <KpiCard icon={ChartBarIcon} label="Outstanding" value={formatNairaCompact(m.outstandingPrincipalKobo)} change={monthOverMonth(timeline, 'outstandingKobo')} changeLabel="vs last month" href="#repayments" hrefLabel="View repayments" />
          <KpiCard icon={ScaleIcon} label="Verified procurement" tag={dev === null ? undefined : short ? `${formatPercent(dev)} short` : 'On target'} value={formatVolume(m.verifiedActualVolume, t.volumeUnit)} change={null} href="#reports" hrefLabel="View reports" />
          <KpiCard icon={BellAlertIcon} label="Open alerts" value={String(openAlerts.length)} change={null} href={alertsHref} hrefLabel="View alerts" />
        </div>
      </Container>

      <Container>
        <div className={ROW}>
          <CardShell title="Milestones" description="The agreed timeline for this transaction." className={NARROW}>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <MilestoneList milestones={view.milestones} today={today} />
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
          <CardShell title="Open alerts" description="Risks Prudent's rules engine has raised, with Prudent's recommendation where recorded." className={NARROW}>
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
            title="Published monitoring reports"
            columns={columns}
            rows={rows}
            empty={<EmptyState icon={DocumentTextIcon} title="No published reports yet" description="Prudent publishes a report after each verified site visit." />}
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
        <div className={ROW}>
          <div className={NARROW}>
            <MarketPricePanel commodity={t.commodity} price={view.marketPrice} unit={t.volumeUnit} />
          </div>
          <div className={WIDE}>
            <CardShell title="Prudent's recommendations" description="Mitigation actions Prudent has recorded on this transaction, newest first." className="flex-1">
              <RecommendationList recommendations={view.recommendations} alerts={view.alerts} />
            </CardShell>
          </div>
        </div>
      </Container>
    </>
  );
}
