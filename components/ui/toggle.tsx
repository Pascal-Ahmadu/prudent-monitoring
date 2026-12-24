'use client';

import { useId, useState } from 'react';

/**
 * Toggle per spec: 36×20 pill with 2px padding and a 16px white knob with
 * shadow-sm; brand-600 when on, neutral-200 when off. Label is text sm
 * medium neutral-700 with optional text sm supporting text in neutral-600.
 * Submits through a hidden input so it works in plain forms.
 */
export function Toggle({
  name,
  label,
  description,
  defaultChecked = false,
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  description?: string;
  defaultChecked?: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}) {
  const [checked, setChecked] = useState(defaultChecked);
  const id = useId();
  const toggle = () => {
    if (disabled) return;
    setChecked((c) => {
      onChange?.(!c);
      return !c;
    });
  };
  return (
    <div className="flex items-start gap-2">
      <input type="hidden" name={name} value={checked ? 'on' : ''} />
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={description ? `${id}-desc` : undefined}
        disabled={disabled}
        onClick={toggle}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-xl p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60 ${
          checked ? 'bg-brand-600' : 'bg-neutral-200'
        }`}
      >
        <span className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
      </button>
      <label htmlFor={id} className="flex cursor-pointer flex-col">
        <span className="text-sm font-medium text-neutral-700">{label}</span>
        {description ? (
          <span id={`${id}-desc`} className="text-sm text-neutral-600">
            {description}
          </span>
        ) : null}
      </label>
    </div>
  );
}
