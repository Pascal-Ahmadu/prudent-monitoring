/** Logomark + wordmark, per the spec's 32px gradient tile with a brand-purple orb. */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        aria-hidden
        className="relative grid h-8 w-8 place-items-center rounded-lg border border-black/10 bg-white shadow-sm"
        style={{ backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.2) 0%, rgba(0,0,0,0.12) 100%)' }}
      >
        <span
          className="h-4 w-4 rounded-full shadow-sm"
          style={{ backgroundImage: 'linear-gradient(26.57deg, #53389E 8.33%, #6941C6 91.67%)' }}
        />
      </span>
      <span className="text-[17px] font-semibold tracking-tight text-neutral-900">Prudent Monitoring</span>
    </span>
  );
}
