import Link from 'next/link';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'tertiary' | 'destructive' | 'link';
type Size = 'md' | 'lg';

const base =
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60';

/** Spec: md = 40px / text-sm / px-4; lg = 44px / text-base / px-[18px]. */
const sizes: Record<Size, string> = {
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-[18px] text-base',
};

const variants: Record<Variant, string> = {
  primary: 'text-white bg-brand-600 border border-brand-600 shadow-xs hover:bg-brand-700 hover:border-brand-700',
  secondary: 'text-neutral-700 bg-white border border-neutral-300 shadow-xs hover:bg-neutral-50',
  tertiary: 'text-brand-700 bg-brand-50 border border-brand-50 shadow-xs hover:bg-brand-100',
  destructive: 'text-white bg-red-600 border border-red-600 shadow-xs hover:bg-red-700 hover:border-red-700 focus-visible:ring-red-100',
  link: 'h-auto p-0 text-sm text-brand-700 hover:text-brand-800',
};

const classes = (variant: Variant, size: Size, className: string) =>
  `${base} ${variant === 'link' ? '' : sizes[size]} ${variants[variant]} ${className}`;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = 'primary', size = 'lg', className = '', type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={classes(variant, size, className)} {...rest} />;
}

export interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

export function ButtonLink({ href, variant = 'primary', size = 'lg', className = '', children, ...rest }: ButtonLinkProps) {
  return (
    <Link href={href} className={classes(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}
