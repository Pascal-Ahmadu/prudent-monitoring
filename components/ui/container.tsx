import type { ReactNode } from 'react';

/** Spec container: 1280px max, 32px gutters (16px on phones). */
export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  // min-w-0: as a flex child, the container must not grow to the min-content width of a wide table inside it.
  return <div className={`mx-auto w-full min-w-0 max-w-[1280px] px-4 sm:px-8 ${className}`}>{children}</div>;
}
