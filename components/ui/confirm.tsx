'use client';

import { useId, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { ExclamationCircleIcon } from '@heroicons/react/24/outline';
import { Button } from './button';
import { Modal } from './modal';

/**
 * Confirmation modal per spec: 400px panel, red featured icon (red-100 fill,
 * red-50 ring, 24px alert-circle in red-600), text lg semibold title and
 * text sm supporting text, then Cancel and a red destructive button, each
 * growing to half the width and 44px tall. Use for anything hard to undo.
 */
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  pending = false,
  icon = ExclamationCircleIcon,
  tone = 'danger',
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pending?: boolean;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  tone?: 'danger' | 'brand';
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={icon}
      iconTone={tone}
      title={title}
      description={description}
      actions={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="button" variant={tone === 'danger' ? 'destructive' : 'primary'} onClick={onConfirm} disabled={pending} aria-busy={pending}>
            {pending ? 'Working…' : confirmLabel}
          </Button>
        </>
      }
    />
  );
}

/**
 * A button that asks before submitting a server action. The hidden form
 * carries `fields`; confirming submits it. Everything about the trigger
 * (class, children) is up to the caller so it fits menus, headers and rows.
 */
export function ConfirmButton({
  action,
  fields = {},
  title,
  description,
  confirmLabel,
  tone = 'danger',
  icon,
  className,
  children,
  disabled,
}: {
  action: (formData: FormData) => void | Promise<void>;
  fields?: Record<string, string>;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  tone?: 'danger' | 'brand';
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  className?: string;
  children: ReactNode;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const id = useId();
  return (
    <>
      <form ref={formRef} id={id} action={action} onSubmit={() => setPending(true)}>
        {Object.entries(fields).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
      </form>
      <button type="button" form={id} className={className} disabled={disabled || pending} aria-busy={pending} onClick={() => setOpen(true)}>
        {children}
      </button>
      <ConfirmModal
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          formRef.current?.requestSubmit();
        }}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        pending={pending}
        tone={tone}
        icon={icon}
      />
    </>
  );
}
