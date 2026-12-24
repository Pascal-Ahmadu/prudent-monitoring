import type { ComponentType, InputHTMLAttributes, SVGProps } from 'react';

export interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  /** Optional 20px leading icon in neutral-500, per the modal spec's "mail" input. */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** Visually hide the label (spec: second field in a stack shows no label). */
  hideLabel?: boolean;
  /** Leading add-on per spec, e.g. "http://": text md neutral-500 in its own bordered cell. */
  addon?: string;
}

/** Label + input + hint/error, per the "Input field" spec: 44px tall, 8px radius, xs shadow. */
export function InputField({ id, label, hint, error, icon: Icon, hideLabel = false, addon, className = '', ...rest }: InputFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-neutral-700'}>
        {label}
      </label>
      <span className="relative flex">
        {addon ? (
          <span className="inline-flex h-11 shrink-0 items-center rounded-l-lg border border-r-0 border-neutral-300 bg-white py-2.5 pl-3.5 pr-3 text-base text-neutral-500 shadow-xs">
            {addon}
          </span>
        ) : null}
        {Icon ? <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-500" aria-hidden /> : null}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-11 w-full min-w-0 border bg-white py-2.5 pr-3.5 text-base text-neutral-900 shadow-xs placeholder:text-neutral-500 focus:outline-none focus:ring-4 ${addon ? 'rounded-r-lg' : 'rounded-lg'} ${Icon ? 'pl-[42px]' : 'pl-3.5'} ${
            error ? 'border-error-500 focus:border-error-500 focus:ring-error-500/15' : 'border-neutral-300 focus:border-brand-300 focus:ring-brand-100'
          } ${className}`}
          {...rest}
        />
      </span>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-error-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-neutral-600">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
