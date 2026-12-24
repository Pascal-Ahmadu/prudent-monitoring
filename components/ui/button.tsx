import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'link';

const base =
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60';

const variants: Record<Variant, string> = {
  primary: 'h-11 px-[18px] text-base text-white bg-brand-600 border border-brand-600 shadow-xs hover:bg-brand-700 hover:border-brand-700',
  secondary: 'h-11 px-4 text-base text-neutral-700 bg-white border border-neutral-300 shadow-xs hover:bg-neutral-50',
  link: 'h-5 p-0 text-sm text-brand-700 hover:text-brand-800',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = 'primary', className = '', type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={`${base} ${variants[variant]} ${className}`} {...rest} />;
}
