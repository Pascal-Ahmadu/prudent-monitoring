/**
 * Prudent Monitoring logo: a brand-gradient tile carrying a shield (independent
 * oversight) with a check (verified), next to the wordmark. Inline SVG so it is
 * crisp at any size and needs no asset request. The same mark is app/icon.svg.
 */

export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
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
        <linearGradient id="pm-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7F56D9" />
          <stop offset="1" stopColor="#42307D" />
        </linearGradient>
        <linearGradient id="pm-gloss" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#pm-tile)" />
      <rect x="0.5" y="0.5" width="31" height="15" rx="7.5" fill="url(#pm-gloss)" />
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

export function Logo({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      {!compact && (
        <span className="text-[17px] leading-none tracking-tight text-neutral-900">
          <span className="font-semibold">Prudent</span>
          <span className="font-normal text-neutral-600"> Monitoring</span>
        </span>
      )}
    </span>
  );
}
