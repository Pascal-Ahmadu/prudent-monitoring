/** 40px round avatar showing initials; used for parties and the signed-in user (no photos in the MVP). */
export function Avatar({ name, size = 40, tone = 'brand', className = '' }: { name: string; size?: number; tone?: 'brand' | 'neutral' | 'light'; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  const palette =
    tone === 'light' ? 'bg-white/20 text-white ring-1 ring-white/30' : tone === 'neutral' ? 'bg-neutral-100 text-neutral-700' : 'bg-brand-100 text-brand-700';
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center rounded-full font-semibold ${palette} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.35) }}
    >
      {initials}
    </span>
  );
}
