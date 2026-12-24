'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CheckIcon, ChevronDownIcon } from '@heroicons/react/20/solid';
import { isInside, Popover } from './popover';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectFieldProps {
  id: string;
  /** Form field name; the chosen value is submitted through a hidden input. */
  name: string;
  label: string;
  options: SelectOption[];
  placeholder?: string;
  hint?: string;
  error?: string;
  defaultValue?: string;
  required?: boolean;
  disabled?: boolean;
  /** md = 44px (forms), sm = 40px (filter popovers). */
  size?: 'md' | 'sm';
  /** Visually hide the label. */
  hideLabel?: boolean;
  className?: string;
  onChange?: (value: string) => void;
}

/**
 * Custom select (no native <select>): a 44px trigger styled like the input
 * spec (neutral-300 border, 8px radius, xs shadow, chevron), opening a white
 * listbox (8px radius, neutral-200 border, shadow-lg) of 44px options with a
 * brand-600 check on the chosen one. Keyboard: arrows move, Enter/Space
 * choose, Escape closes, Home/End jump, typing jumps to a matching label.
 * The value is submitted through a hidden input so it works in plain forms
 * and server actions.
 */
export function SelectField({
  id,
  name,
  label,
  options,
  placeholder = 'Select…',
  hint,
  error,
  defaultValue = '',
  required,
  disabled,
  size = 'md',
  hideLabel = false,
  className = '',
  onChange,
}: SelectFieldProps) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, options.findIndex((o) => o.value === defaultValue)));
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: '', at: 0 });
  const listboxId = useId();
  const selected = options.find((o) => o.value === value);
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  // Close on an outside click.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!isInside(rootRef.current, e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Keep the active option in view while navigating with the keyboard.
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  const choose = (index: number) => {
    const option = options[index];
    if (!option) return;
    setValue(option.value);
    setActiveIndex(index);
    setOpen(false);
    onChange?.(option.value);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const last = options.length - 1;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) setOpen(true);
        else setActiveIndex((i) => Math.min(last, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) setOpen(true);
        else setActiveIndex((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        if (open) {
          e.preventDefault();
          setActiveIndex(0);
        }
        break;
      case 'End':
        if (open) {
          e.preventDefault();
          setActiveIndex(last);
        }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (open) choose(activeIndex);
        else setOpen(true);
        break;
      case 'Escape':
        if (open) {
          e.preventDefault();
          setOpen(false);
        }
        break;
      case 'Tab':
        setOpen(false);
        break;
      default: {
        if (e.key.length !== 1 || e.altKey || e.ctrlKey || e.metaKey) return;
        const now = Date.now();
        const text = (now - typeahead.current.at < 600 ? typeahead.current.text : '') + e.key.toLowerCase();
        typeahead.current = { text, at: now };
        const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(text));
        if (hit >= 0) {
          setActiveIndex(hit);
          if (!open) choose(hit);
        }
      }
    }
  };

  const trigger = size === 'sm' ? 'h-10 text-sm' : 'h-11 text-base';
  const optionRow = size === 'sm' ? 'h-10 text-sm' : 'h-11 text-base';

  return (
    <div ref={rootRef} className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-medium text-neutral-700'}>
        {label}
      </label>
      <div className="relative">
        <input type="hidden" name={name} value={value} />
        <button
          ref={triggerRef}
          id={id}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          onClick={() => setOpen((o) => !o)}
          onKeyDown={onKeyDown}
          className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white py-2.5 pl-3.5 pr-3 text-left shadow-xs focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-neutral-50 ${trigger} ${
            error ? 'border-error-500 focus:border-error-500 focus:ring-error-500/15' : 'border-neutral-300 focus:border-brand-300 focus:ring-brand-100'
          } ${open ? (error ? '' : 'border-brand-300 ring-4 ring-brand-100') : ''}`}
        >
          <span className={`truncate ${selected ? 'text-neutral-900' : 'text-neutral-500'}`}>{selected ? selected.label : placeholder}</span>
          <ChevronDownIcon className={`h-5 w-5 shrink-0 text-neutral-500 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>

        <Popover anchorRef={triggerRef} open={open} estimatedHeight={Math.min(256, options.length * 44 + 12)}>
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={id}
            aria-activedescendant={`${listboxId}-${activeIndex}`}
            className="max-h-64 overflow-y-auto rounded-lg border border-neutral-200 bg-white p-1.5 shadow-lg"
          >
            {options.length === 0 ? <li className="px-2.5 py-2 text-sm text-neutral-500">No options</li> : null}
            {options.map((o, i) => {
              const isSelected = o.value === value;
              const isActive = i === activeIndex;
              return (
                <li
                  key={o.value}
                  id={`${listboxId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(i)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 ${optionRow} ${isActive ? 'bg-neutral-50' : ''} ${
                    isSelected ? 'font-medium text-neutral-900' : 'text-neutral-900'
                  }`}
                >
                  <span className="truncate">{o.label}</span>
                  {isSelected ? <CheckIcon className="h-5 w-5 shrink-0 text-brand-600" aria-hidden /> : null}
                </li>
              );
            })}
          </ul>
        </Popover>
      </div>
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
