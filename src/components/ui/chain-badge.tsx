import { monadChain } from "@/config/chains";

const MONAD_LOGO = "https://static.debank.com/image/monad_token/logo_url/monad/9df1611d238781f78045fba9101359a3.png";

interface ChainBadgeProps {
  chainId?: number;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Small chain indicator badge - shows Monad icon for Monad NFTs/collections
 * Only renders for non-default chains (Monad). Gravity is implicit.
 */
export function ChainBadge({ chainId, size = "sm", className = "" }: ChainBadgeProps) {
  if (!chainId || chainId !== monadChain.id) return null;

  const sizeClass = size === "sm" ? "w-4 h-4" : "w-5 h-5";

  return (
    <div 
      className={`inline-flex items-center justify-center rounded-full bg-background/80 backdrop-blur-sm border border-border/50 p-0.5 ${className}`}
      title="Monad Network"
    >
      <img
        src={MONAD_LOGO}
        alt="Monad"
        className={`${sizeClass} rounded-full`}
        loading="lazy"
      />
    </div>
  );
}
