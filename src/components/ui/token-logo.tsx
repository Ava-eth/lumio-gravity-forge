/**
 * TokenLogo / ChainLogo — Shared image components with polished gradient fallbacks.
 * Supports primary + fallback image URLs before showing gradient.
 */

import { useState } from 'react';
import { cn } from '@/lib/utils';

/** Deterministic gradient from a string (symbol/name) */
function hashToGradient(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash) % 360;
  const h2 = (h1 + 40) % 360;
  return `linear-gradient(135deg, hsl(${h1} 60% 40%), hsl(${h2} 70% 30%))`;
}

interface LogoProps {
  src?: string;
  /** Secondary image URL to try if primary fails */
  fallbackSrc?: string;
  alt: string;
  fallback: string;
  size?: string;
  className?: string;
}

export function TokenLogo({ src, fallbackSrc, alt, fallback, size = 'w-6 h-6', className }: LogoProps) {
  const [failCount, setFailCount] = useState(0);

  const activeSrc = failCount === 0 ? src : failCount === 1 ? fallbackSrc : undefined;

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={alt}
        className={cn(size, 'rounded-full object-cover shrink-0', className)}
        onError={() => setFailCount((c) => c + 1)}
        loading="lazy"
      />
    );
  }

  const label = (fallback || alt || '??').slice(0, 2).toUpperCase();
  return (
    <div
      className={cn(size, 'rounded-full flex items-center justify-center shrink-0', className)}
      style={{ background: hashToGradient(fallback || alt) }}
      title={alt}
    >
      <span className="text-[10px] font-bold text-white/90 leading-none select-none">{label}</span>
    </div>
  );
}

export function ChainLogo({ src, fallbackSrc, alt, fallback, size = 'w-5 h-5', className }: LogoProps) {
  const [failCount, setFailCount] = useState(0);

  const activeSrc = failCount === 0 ? src : failCount === 1 ? fallbackSrc : undefined;

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={alt}
        className={cn(size, 'rounded-full object-cover shrink-0', className)}
        onError={() => setFailCount((c) => c + 1)}
        loading="lazy"
      />
    );
  }

  const label = (fallback || alt || '??').slice(0, 2).toUpperCase();
  return (
    <div
      className={cn(size, 'rounded-full flex items-center justify-center shrink-0', className)}
      style={{ background: hashToGradient(fallback || alt) }}
      title={alt}
    >
      <span className="text-[9px] font-bold text-white/90 leading-none select-none">{label}</span>
    </div>
  );
}
