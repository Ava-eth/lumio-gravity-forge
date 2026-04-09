import gravityLogo from "@/assets/gravity-logo.png";

const MONAD_LOGO = "https://static.debank.com/image/monad_token/logo_url/monad/9df1611d238781f78045fba9101359a3.png";
const GRAVITY_CHAIN_ID = 1625;
const MONAD_CHAIN_ID = 143;

interface CreatorChainBadgesProps {
  chains?: number[];
}

/**
 * Displays small chain logos (Gravity / Monad) beside a creator's name/badge.
 * Same size as the verified checkmark (~16px).
 */
export function CreatorChainBadges({ chains }: CreatorChainBadgesProps) {
  if (!chains || chains.length === 0) return null;

  const hasGravity = chains.includes(GRAVITY_CHAIN_ID);
  const hasMonad = chains.includes(MONAD_CHAIN_ID);

  if (!hasGravity && !hasMonad) return null;

  return (
    <span className="inline-flex items-center gap-0.5 flex-shrink-0">
      {hasGravity && (
        <img
          src={gravityLogo}
          alt="Gravity"
          className="w-4 h-4 rounded-full"
          title="Gravity Chain"
          loading="lazy"
        />
      )}
      {hasMonad && (
        <img
          src={MONAD_LOGO}
          alt="Monad"
          className="w-4 h-4 rounded-full"
          title="Monad Network"
          loading="lazy"
        />
      )}
    </span>
  );
}
