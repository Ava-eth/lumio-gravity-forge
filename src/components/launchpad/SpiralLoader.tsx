/**
 * SpiralLoader — animated spiral used to mask cross-chain bridging.
 * Shows a rotating gradient spiral with an optional centered status word.
 */
import { cn } from '@/lib/utils';

interface Props {
  size?: number;
  label?: string;
  className?: string;
}

export default function SpiralLoader({ size = 120, label, className }: Props) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3', className)}>
      <div
        className="relative"
        style={{ width: size, height: size }}
        role="status"
        aria-label={label || 'Bridging'}
      >
        {/* Outer slow ring */}
        <div
          className="absolute inset-0 rounded-full border-2 border-transparent animate-[spin_4s_linear_infinite]"
          style={{
            borderTopColor: 'hsl(var(--primary))',
            borderRightColor: 'hsl(var(--primary) / 0.4)',
          }}
        />
        {/* Mid ring (reverse) */}
        <div
          className="absolute inset-3 rounded-full border-2 border-transparent animate-[spin_2.5s_linear_infinite_reverse]"
          style={{
            borderTopColor: 'hsl(var(--primary) / 0.7)',
            borderLeftColor: 'hsl(var(--primary) / 0.2)',
          }}
        />
        {/* Inner fast ring */}
        <div
          className="absolute inset-6 rounded-full border-2 border-transparent animate-[spin_1.2s_linear_infinite]"
          style={{
            borderTopColor: 'hsl(var(--primary))',
            borderBottomColor: 'hsl(var(--primary) / 0.3)',
          }}
        />
        {/* Pulsing core */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-3 h-3 rounded-full bg-primary animate-[pulse_1.4s_ease-in-out_infinite]" />
        </div>
      </div>
      {label && (
        <p className="text-xs text-muted-foreground animate-pulse">{label}</p>
      )}
    </div>
  );
}
