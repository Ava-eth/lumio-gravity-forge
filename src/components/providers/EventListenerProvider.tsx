import { ReactNode } from 'react';
import { useContractEventListeners, useStakingEventListener, useTokenFactoryEventListener } from '@/hooks/useContractEventListeners';
import { useNFTStatsUpdater } from '@/hooks/useNFTStatsUpdater';
import { useMarketplaceEventListener } from '@/hooks/useMarketplaceEventListener';

/**
 * Provider component that sets up all contract event listeners
 * This should wrap the app to enable real-time blockchain event tracking
 */
export function EventListenerProvider({ children }: { children: ReactNode }) {
  // Set up all global event listeners
  useContractEventListeners();
  useStakingEventListener();
  useTokenFactoryEventListener();
  useNFTStatsUpdater();
  
  // Marketplace event listener (both OpenMarket + LumioMarketplace, runs every 2 minutes)
  useMarketplaceEventListener();

  return <>{children}</>;
}
