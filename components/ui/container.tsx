import type { ReactNode } from 'react';

/** Spec container: 1280px max, 32px gutters (16px on phones). */
export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1280px] px-4 sm:px-8 ${className}`}>{children}</div>;
}
