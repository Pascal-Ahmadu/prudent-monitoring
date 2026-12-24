import { LightBulbIcon } from '@heroicons/react/24/outline';
import type { Alert, Recommendation } from '@/lib/domain/types';
import { EmptyState } from '@/components/ui/empty-state';
import { formatDateTime, RULE_LABEL } from '@/lib/utils/format';

export function RecommendationList({ recommendations, alerts }: { recommendations: Recommendation[]; alerts: Alert[] }) {
  if (recommendations.length === 0) {
    return <EmptyState icon={LightBulbIcon} title="No recommendations" description="Prudent records mitigation actions here; they are visible to both parties." />;
  }
  const sorted = [...recommendations].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return (
    <ul className="divide-y divide-neutral-200">
      {sorted.map((r) => {
        const alert = alerts.find((a) => a.id === r.alertId);
        return (
          <li key={r.id} className="flex flex-col gap-1 px-5 py-4">
            <p className="text-sm text-neutral-800">{r.text}</p>
            <p className="text-xs text-neutral-500">
              {formatDateTime(r.createdAt)}
              {alert ? ` · In response to: ${RULE_LABEL[alert.rule] ?? alert.rule}` : ' · General'}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
