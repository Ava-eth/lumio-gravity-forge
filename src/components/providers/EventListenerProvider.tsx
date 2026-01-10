import { ReactNode } from 'react';

/**
 * Provider component that sets up all contract event listeners
 * 
 * DISABLED: Real-time blockchain event polling was causing 1000+ RPC requests
 * and rate limiting (429 errors) from rpc.gravity.xyz
 * 
 * All data is now synced via:
 * - Supabase edge functions (cron jobs)
 * - marketplace_collections table (unified source of truth)
 * - Database-first approach with no blockchain fallbacks
 * 
 * The 20+ watchContractEvent listeners were polling every ~4 seconds,
 * overwhelming the RPC endpoint. Re-enable selectively if needed.
 */
export function EventListenerProvider({ children }: { children: ReactNode }) {
  // All blockchain event listeners disabled to prevent RPC rate limiting
  // Previously had:
  // - useContractEventListeners (18 watchers)
  // - useStakingEventListener
  // - useTokenFactoryEventListener  
  // - useNFTStatsUpdater (2 watchers)
  // - useMarketplaceEventListener

  return <>{children}</>;
}
