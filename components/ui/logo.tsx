import { useId } from 'react';

/**
 * Prudent Monitoring logo: a brand-gradient tile carrying a shield (independent
 * oversight) with a check (verified), next to the wordmark. Inline SVG so it is
 * crisp at any size and needs no asset request. The same mark is app/icon.svg.
 */

export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  // Gradient ids must be unique per instance: a hidden instance (e.g. the desktop
  // header at mobile widths) would otherwise capture the id and the visible mark
  // would reference a gradient inside a display:none subtree, which paints nothing.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const tile = `pm-tile-${uid}`;
  const gloss = `pm-gloss-${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden
      className={className}
      role="img"
    >
      <defs>
        <linearGradient id={tile} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7F56D9" />
          <stop offset="1" stopColor="#42307D" />
        </linearGradient>
        <linearGradient id={gloss} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${tile})`} />
      <rect x="0.5" y="0.5" width="31" height="15" rx="7.5" fill={`url(#${gloss})`} />
      {/* Shield */}
      <path
        d="M16 6.5l7 2.6v6.2c0 4.4-2.9 8.1-7 9.7-4.1-1.6-7-5.3-7-9.7V9.1l7-2.6z"
        fill="#FFFFFF"
        fillOpacity="0.16"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Check */}
      <path d="M12.3 16.2l2.6 2.6 4.9-5.2" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className = '', compact = false, tone = 'dark' }: { className?: string; compact?: boolean; tone?: 'dark' | 'light' }) {
  const primary = tone === 'light' ? 'text-white' : 'text-neutral-900';
  const secondary = tone === 'light' ? 'text-brand-100' : 'text-neutral-600';
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      {!compact && (
        <span className={`text-[17px] leading-none tracking-tight ${primary}`}>
          <span className="font-semibold">Prudent</span>
          <span className={`font-normal ${secondary}`}> Monitoring</span>
        </span>
      )}
    </span>
  );
}
