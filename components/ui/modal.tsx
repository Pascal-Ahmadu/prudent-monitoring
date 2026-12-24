'use client';

import type { ComponentType, ReactNode, SVGProps } from 'react';
import { useEffect, useId, useRef } from 'react';

/**
 * Featured icon per spec: 48px circle, brand-100 fill with an 8px brand-50
 * ring, holding a 24px brand-600 icon.
 */
export function FeaturedIcon({ icon: Icon, tone = 'brand', className = '' }: { icon: ComponentType<SVGProps<SVGSVGElement>>; tone?: 'brand' | 'danger'; className?: string }) {
  const palette = tone === 'danger' ? 'border-red-50 bg-red-100 text-red-600' : 'border-brand-50 bg-brand-100 text-brand-600';
  return (
    <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full border-8 ${palette} ${className}`} aria-hidden>
      <Icon className="h-6 w-6" />
    </span>
  );
}

/**
 * Modal per spec: 400px white panel, 24px padding, 32px between content and
 * actions, 12px radius and shadow-xl, centred over a dimmed backdrop. Content
 * puts the featured icon and the title (text lg semibold) on one line, the
 * supporting text (text sm neutral-600) under them, then the body (20px gap). Actions sit in a row with 12px
 * gaps, each button growing equally (44px tall).
 *
 * Closes on Escape or a backdrop click. The header and the actions are
 * fixed; a tall body scrolls between them.
 */
export function Modal({
  open,
  onClose,
  icon,
  iconTone = 'brand',
  title,
  description,
  children,
  actions,
  width = 400,
}: {
  open: boolean;
  onClose: () => void;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** Red featured icon for destructive confirmations. */
  iconTone?: 'brand' | 'danger';
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  /** Panel width in px; the spec's 400 by default, wider for forms. */
  width?: 400 | 560 | 640;
}) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  // Put focus on the first field (or button) so keyboard users land inside the dialog.
  useEffect(() => {
    if (!open) return;
    const focusFirst = () => panelRef.current?.querySelector<HTMLElement>('input:not([type=hidden]), textarea, [role=combobox], button:not([aria-label="Close dialog"])')?.focus();
    const t = setTimeout(focusFirst, 0);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button type="button" aria-label="Close dialog" onClick={onClose} className="absolute inset-0 bg-neutral-900/50 backdrop-blur-[2px]" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        style={{ maxWidth: width }}
        className="relative flex max-h-[calc(100vh-32px)] w-full flex-col gap-8 overflow-hidden whitespace-normal rounded-xl bg-white p-6 text-left shadow-xl"
      >
        {/* Header and actions stay put; only the body scrolls when the content is taller than the viewport. */}
        <div className="flex min-h-0 flex-1 flex-col gap-5">
          <div className="flex shrink-0 flex-col gap-2">
            <div className="flex items-center gap-4">
              {icon ? <FeaturedIcon icon={icon} tone={iconTone} /> : null}
              <h2 id={titleId} className="text-lg font-semibold leading-7 text-neutral-900">
                {title}
              </h2>
            </div>
            {description ? (
              <p id={descId} className="text-sm leading-5 text-neutral-600">
                {description}
              </p>
            ) : null}
          </div>
          {children ? <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">{children}</div> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-start gap-3 [&>*]:flex-1">{actions}</div> : null}
      </div>
    </div>
  );
}
