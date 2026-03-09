/**
 * TokenLogo / ChainLogo — Shared image components with polished gradient fallbacks.
 * Replaces the ugly 2-letter text boxes when images fail to load.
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
  alt: string;
  fallback: string;
  size?: string;
  className?: string;
}

export function TokenLogo({ src, alt, fallback, size = 'w-6 h-6', className }: LogoProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        className={cn(size, 'rounded-full object-cover', className)}
        onError={() => setFailed(true)}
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

export function ChainLogo({ src, alt, fallback, size = 'w-5 h-5', className }: LogoProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        className={cn(size, 'rounded-full object-cover', className)}
        onError={() => setFailed(true)}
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
