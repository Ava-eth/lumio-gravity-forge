import { monadChain, baseChain } from "@/config/chains";

const MONAD_LOGO = "https://static.debank.com/image/monad_token/logo_url/monad/9df1611d238781f78045fba9101359a3.png";
const BASE_LOGO = "https://raw.githubusercontent.com/base-org/brand-kit/main/logo/symbol/Base_Symbol_Blue.svg";

interface ChainBadgeProps {
  chainId?: number;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Small chain indicator badge - shows icon for non-Gravity chains (Monad, Base).
 * Gravity is the default and is implicit (no badge).
 */
export function ChainBadge({ chainId, size = "sm", className = "" }: ChainBadgeProps) {
  if (!chainId) return null;

  const isMonad = chainId === monadChain.id;
  const isBase = chainId === baseChain.id;
  if (!isMonad && !isBase) return null;

  const sizeClass = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  const logo = isMonad ? MONAD_LOGO : BASE_LOGO;
  const label = isMonad ? "Monad" : "Base";

  return (
    <div
      className={`inline-flex items-center justify-center rounded-full bg-background/80 backdrop-blur-sm border border-border/50 p-0.5 ${className}`}
      title={`${label} Network`}
    >
      <img
        src={logo}
        alt={label}
        className={`${sizeClass} rounded-full`}
        loading="lazy"
      />
    </div>
  );
}
