import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { gravityChain, monadChain, baseChain } from '@/config/chains';
import { getChainCurrency } from '@/lib/chainCurrency';

/**
 * Detect which chain a collection belongs to.
 * Uses user_contracts.chain_id first, then nft_metadata.chain_id, falls back to Gravity.
 */
export function useCollectionChain(collectionAddress?: string) {
  const { data: chainId = gravityChain.id } = useQuery({
    queryKey: ['collection-chain', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return gravityChain.id;
      const addr = collectionAddress.toLowerCase();

      // Prefer user_contracts (authoritative for deployed collections)
      const { data: uc } = await supabase
        .from('user_contracts')
        .select('chain_id')
        .eq('contract_address', addr)
        .not('chain_id', 'is', null)
        .limit(1)
        .maybeSingle();
      if (uc?.chain_id) return uc.chain_id;

      // Fallback to nft_metadata
      const { data } = await supabase
        .from('nft_metadata')
        .select('chain_id')
        .eq('collection_address', addr)
        .not('chain_id', 'is', null)
        .limit(1)
        .maybeSingle();

      return data?.chain_id || gravityChain.id;
    },
    enabled: !!collectionAddress,
    staleTime: 60 * 60 * 1000,
    gcTime: 2 * 60 * 60 * 1000,
  });

  const isMonad = chainId === monadChain.id;
  const isBase = chainId === baseChain.id;
  const currencySymbol = getChainCurrency(chainId);
  const chain = isMonad ? monadChain : isBase ? baseChain : gravityChain;
  const explorerBaseUrl = chain.blockExplorers.default.url;
  const chainName = isMonad ? 'Monad' : isBase ? 'Base' : 'Gravity';

  const getAddressUrl = (addr: string) => `${explorerBaseUrl}/address/${addr}`;
  const getTxUrl = (hash: string) => `${explorerBaseUrl}/tx/${hash}`;

  return {
    chainId,
    isMonad,
    isBase,
    currencySymbol,
    explorerBaseUrl,
    chainName,
    chain,
    getAddressUrl,
    getTxUrl,
  };
}
