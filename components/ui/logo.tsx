import Image from 'next/image';

/**
 * Brand assets supplied as PNG lockups (mark + wordmark), trimmed of their
 * transparent padding. `dark` is the purple lockup for light backgrounds,
 * `light` the white lockup for the brand bar. Served unoptimised because the
 * Cloudflare deployment has no image-optimisation binding.
 */
const LOCKUP = {
  dark: { src: '/images/logo-purple.png', width: 1026, height: 332 },
  light: { src: '/images/logo-white.png', width: 987, height: 330 },
} as const;

const MARK = {
  dark: '/images/logo-mark-purple.png',
  light: '/images/logo-mark-white.png',
} as const;

export function Logo({ tone = 'dark', height = 40, className = '' }: { tone?: 'dark' | 'light'; height?: number; className?: string }) {
  const asset = LOCKUP[tone];
  const width = Math.round((asset.width / asset.height) * height);
  return (
    <Image
      src={asset.src}
      alt="Prudent Monitoring"
      width={width}
      height={height}
      unoptimized
      priority
      className={`h-auto w-auto ${className}`}
      style={{ height, width }}
    />
  );
}

/** Mark only (shield, chart and arrow), for compact placements such as the mobile login. */
export function LogoMark({ tone = 'dark', size = 32, className = '' }: { tone?: 'dark' | 'light'; size?: number; className?: string }) {
  return <Image src={MARK[tone]} alt="" aria-hidden width={size} height={size} unoptimized className={className} style={{ height: size, width: size }} />;
}
