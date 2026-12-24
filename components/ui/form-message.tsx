import { CheckCircleIcon, ExclamationTriangleIcon } from '@heroicons/react/20/solid';

/** Form-level feedback from a server action. Renders nothing when there is nothing to say. */
export function FormMessage({ message, issues, tone = 'error' }: { message?: string; issues?: string[]; tone?: 'error' | 'success' }) {
  if (!message && (!issues || issues.length === 0)) return null;
  const isError = tone === 'error';
  const Icon = isError ? ExclamationTriangleIcon : CheckCircleIcon;
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
        isError ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'
      }`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="flex flex-col gap-1">
        {message ? <p>{message}</p> : null}
        {issues && issues.length > 0 ? (
          <ul className="list-disc pl-4">
            {issues.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
