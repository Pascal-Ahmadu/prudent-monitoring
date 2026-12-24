import type { ReactNode } from 'react';

/** Section header per spec: text lg semibold + text sm supporting text, 4px apart, 1px bottom padding. */
export function SectionHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex flex-col gap-1 pb-px">
      <h2 className="text-lg font-semibold leading-7 text-neutral-900">{title}</h2>
      {description ? <p className="text-sm leading-5 text-neutral-600">{description}</p> : null}
    </div>
  );
}

/**
 * Form card per spec: white, 12px radius, shadow-sm; content with 24px
 * padding and 24px gaps; a footer below a neutral-200 divider with 16/24
 * padding and right-aligned actions 12px apart.
 */
export function FormCard({ children, footer, className = '' }: { children: ReactNode; footer?: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col rounded-xl bg-white shadow-sm ring-1 ring-neutral-200/60 ${className}`}>
      <div className="flex flex-col gap-6 p-6">{children}</div>
      {footer ? (
        <div className="flex flex-col">
          <div className="h-px bg-neutral-200" aria-hidden />
          <div className="flex items-center justify-end gap-3 px-6 py-4">{footer}</div>
        </div>
      ) : null}
    </div>
  );
}

/** A section per spec: header, then the card, 24px apart, 640px wide and centred. */
export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="mx-auto flex w-full max-w-[640px] flex-col gap-6">
      <SectionHeader title={title} description={description} />
      {children}
    </section>
  );
}
