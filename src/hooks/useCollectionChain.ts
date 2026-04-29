import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { gravityChain, monadChain, getExplorerUrl } from '@/config/chains';

/**
 * Detect which chain a collection belongs to.
 * Uses nft_metadata.chain_id as the source of truth, falls back to Gravity.
 */
export function useCollectionChain(collectionAddress?: string) {
  const { data: chainId = gravityChain.id } = useQuery({
    queryKey: ['collection-chain', collectionAddress?.toLowerCase()],
    queryFn: async () => {
      if (!collectionAddress) return gravityChain.id;
      
      // Check nft_metadata for chain_id
      const { data } = await supabase
        .from('nft_metadata')
        .select('chain_id')
        .eq('collection_address', collectionAddress.toLowerCase())
        .not('chain_id', 'is', null)
        .limit(1)
        .maybeSingle();
      
      return data?.chain_id || gravityChain.id;
    },
    enabled: !!collectionAddress,
    staleTime: 60 * 60 * 1000, // 1 hour
    gcTime: 2 * 60 * 60 * 1000,
  });

  const isMonad = chainId === monadChain.id;
  const currencySymbol = isMonad ? 'MON' : 'G';
  const explorerBaseUrl = isMonad 
    ? monadChain.blockExplorers.default.url 
    : gravityChain.blockExplorers.default.url;
  const chainName = isMonad ? 'Monad' : 'Gravity';
  const chain = isMonad ? monadChain : gravityChain;

  const getAddressUrl = (addr: string) => `${explorerBaseUrl}/address/${addr}`;
  const getTxUrl = (hash: string) => `${explorerBaseUrl}/tx/${hash}`;

  return {
    chainId,
    isMonad,
    currencySymbol,
    explorerBaseUrl,
    chainName,
    chain,
    getAddressUrl,
    getTxUrl,
  };
}
