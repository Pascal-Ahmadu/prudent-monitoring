import type { ComponentType, ReactNode, SVGProps } from 'react';
import { InboxIcon } from '@heroicons/react/24/outline';

export function EmptyState({
  icon: Icon = InboxIcon,
  title,
  description,
  action,
}: {
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-neutral-100 text-neutral-500">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <p className="text-base font-semibold text-neutral-900">{title}</p>
      {description ? <p className="max-w-md text-sm text-neutral-600">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
