import type { MonitoringReport } from '@/lib/domain/types';

type ReportSeed = Pick<MonitoringReport, 'id' | 'transactionId' | 'status'> & Partial<MonitoringReport>;

/** Builds a complete MonitoringReport from the few fields a test cares about. */
export function report(seed: ReportSeed): MonitoringReport {
  return {
    title: `Report ${seed.id}`,
    narrative: '',
    verifiedActualVolume: null,
    observedMetrics: [],
    version: 1,
    createdAt: '2026-12-01T00:00:00Z',
    createdBy: 'u-prudent',
    verifiedAt: null,
    verifiedBy: null,
    publishedAt: null,
    publishedBy: null,
    ...seed,
  };
}
