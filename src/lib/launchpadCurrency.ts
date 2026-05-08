/**
 * Helpers for resolving the native currency / chain metadata from a project's
 * factory address. Centralizes the per-chain branching that was previously
 * inlined in launchpad components.
 */
import { gravityChain, monadChain, baseChain } from '@/config/chains';
import { getChainIdFromFactoryAddress } from '@/config/contracts';
import gravityLogo from '@/assets/gravity-logo.png';
import monadLogo from '@/assets/monad-logo.png';
import baseLogo from '@/assets/base-logo.png';

export interface ChainMeta {
  chainId: number;
  name: string;
  currency: string;
  logo: string;
}

export function getChainMeta(chainId: number | undefined): ChainMeta {
  switch (chainId) {
    case monadChain.id:
      return { chainId: monadChain.id, name: 'Monad', currency: 'MON', logo: monadLogo };
    case baseChain.id:
      return { chainId: baseChain.id, name: 'Base', currency: 'ETH', logo: baseLogo };
    case gravityChain.id:
    default:
      return { chainId: gravityChain.id, name: 'Gravity', currency: 'G', logo: gravityLogo };
  }
}

/** Resolve chain metadata from a launchpad factory address. */
export function getChainMetaForFactory(factoryAddress: string | null | undefined): ChainMeta {
  return getChainMeta(getChainIdFromFactoryAddress(factoryAddress));
}

/** Convenience: just the currency symbol for a factory address. */
export function getCurrencyForFactory(factoryAddress: string | null | undefined): string {
  return getChainMetaForFactory(factoryAddress).currency;
}
