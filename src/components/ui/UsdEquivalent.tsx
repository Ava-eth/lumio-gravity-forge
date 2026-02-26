import { cn } from "@/lib/utils";

const LP_PRICE_USD = 0.002;

interface UsdEquivalentProps {
  /** The amount in the source token (G or LP) */
  amount: number | string | null | undefined;
  /** USD price per unit of the token */
  tokenPriceUsd: number;
  /** Size variant */
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

/**
 * Reusable component to display a USD equivalent below/beside a token amount.
 * Works for any token: G, LP, etc — just pass the per-unit USD price.
 *
 * @example
 * <UsdEquivalent amount={5000} tokenPriceUsd={gPrice} />       // ≈ $4,250.00
 * <UsdEquivalent amount={1200} tokenPriceUsd={0.002} size="xs" /> // ≈ $2.40
 */
export function UsdEquivalent({ amount, tokenPriceUsd, size = "sm", className }: UsdEquivalentProps) {
  const num = typeof amount === "string" ? parseFloat(amount) : (amount ?? 0);
  if (isNaN(num) || num === 0 || !tokenPriceUsd) return null;

  const usd = num * tokenPriceUsd;

  let formatted: string;
  if (usd >= 1_000_000) {
    formatted = `$${(usd / 1_000_000).toFixed(1)}M`;
  } else if (usd >= 1_000) {
    formatted = `$${(usd / 1_000).toFixed(2)}k`;
  } else if (usd >= 0.01) {
    formatted = `$${usd.toFixed(2)}`;
  } else {
    formatted = `$${usd.toFixed(4)}`;
  }

  const sizeClass = {
    xs: "text-[10px]",
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  }[size];

  return (
    <span className={cn(sizeClass, "text-muted-foreground", className)}>
      ≈ {formatted}
    </span>
  );
}

/** Constant LP token price in USD */
export { LP_PRICE_USD };
