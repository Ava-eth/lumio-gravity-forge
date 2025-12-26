import { ReactNode } from 'react';
import { useAccount } from 'wagmi';
import { useContractEventListeners, useStakingEventListener, useTokenFactoryEventListener } from '@/hooks/useContractEventListeners';
import { useNFTStatsUpdater } from '@/hooks/useNFTStatsUpdater';
import { useMarketplaceEventListener } from '@/hooks/useMarketplaceEventListener';

/**
 * Provider component that sets up all contract event listeners
 * Only activates when a wallet is connected to reduce unnecessary polling
 */
export function EventListenerProvider({ children }: { children: ReactNode }) {
  const { isConnected } = useAccount();

  // Only set up event listeners when wallet is connected
  // This significantly reduces background polling when user is just browsing
  useContractEventListeners({ enabled: isConnected });
  useStakingEventListener({ enabled: isConnected });
  useTokenFactoryEventListener({ enabled: isConnected });
  useNFTStatsUpdater({ enabled: isConnected });
  
  // Marketplace event listener (both OpenMarket + LumioMarketplace, runs every 2 minutes)
  useMarketplaceEventListener({ enabled: isConnected });

  return <>{children}</>;
}
