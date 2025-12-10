import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface MintLimitCheck {
  can_mint: boolean;
  limit: number;
  minted: number;
  remaining: number;
  message: string;
}

/**
 * Hook to check if a wallet can mint from a collection
 */
export function useCanWalletMint(collectionAddress: string, walletAddress: string, amount: number = 1) {
  return useQuery({
    queryKey: ['can-wallet-mint', collectionAddress, walletAddress, amount],
    queryFn: async (): Promise<MintLimitCheck> => {
      if (!collectionAddress || !walletAddress) {
        return { can_mint: true, limit: 0, minted: 0, remaining: -1, message: 'No address' };
      }

      const { data, error } = await supabase.rpc('can_wallet_mint', {
        p_collection_address: collectionAddress.toLowerCase(),
        p_wallet_address: walletAddress.toLowerCase(),
        p_amount: amount,
      });

      if (error) {
        console.error('Error checking mint limit:', error);
        // Default to allowing mint if check fails
        return { can_mint: true, limit: 0, minted: 0, remaining: -1, message: 'Check failed' };
      }

      return data as unknown as MintLimitCheck;
    },
    enabled: !!collectionAddress && !!walletAddress,
    staleTime: 10000, // 10 seconds
  });
}

/**
 * Hook to get the mint limit setting for a collection
 */
export function useCollectionMintLimit(collectionAddress: string) {
  return useQuery({
    queryKey: ['collection-mint-limit', collectionAddress],
    queryFn: async () => {
      if (!collectionAddress) return { limit: 0 };

      const { data, error } = await supabase
        .from('user_contracts')
        .select('mint_limit_per_wallet')
        .eq('contract_address', collectionAddress.toLowerCase())
        .single();

      if (error) {
        console.error('Error fetching mint limit:', error);
        return { limit: 0 };
      }

      return { limit: data?.mint_limit_per_wallet || 0 };
    },
    enabled: !!collectionAddress,
  });
}

/**
 * Hook to update the mint limit for a collection
 */
export function useUpdateMintLimit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ collectionAddress, limit }: { collectionAddress: string; limit: number }) => {
      const { data, error } = await supabase
        .from('user_contracts')
        .update({ mint_limit_per_wallet: limit })
        .eq('contract_address', collectionAddress.toLowerCase())
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['collection-mint-limit', variables.collectionAddress] });
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
    },
  });
}

/**
 * Hook to increment wallet mint count after successful mint
 */
export function useIncrementMintCount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      collectionAddress, 
      walletAddress, 
      amount 
    }: { 
      collectionAddress: string; 
      walletAddress: string; 
      amount: number;
    }) => {
      const { data, error } = await supabase.rpc('increment_wallet_mint_count', {
        p_collection_address: collectionAddress.toLowerCase(),
        p_wallet_address: walletAddress.toLowerCase(),
        p_amount: amount,
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: ['can-wallet-mint', variables.collectionAddress, variables.walletAddress] 
      });
    },
  });
}

/**
 * Hook to get wallet's mint count for a collection
 */
export function useWalletMintCount(collectionAddress: string, walletAddress: string) {
  return useQuery({
    queryKey: ['wallet-mint-count', collectionAddress, walletAddress],
    queryFn: async () => {
      if (!collectionAddress || !walletAddress) return 0;

      const { data, error } = await supabase
        .from('collection_wallet_mints')
        .select('mint_count')
        .eq('collection_address', collectionAddress.toLowerCase())
        .eq('wallet_address', walletAddress.toLowerCase())
        .maybeSingle();

      if (error) {
        console.error('Error fetching mint count:', error);
        return 0;
      }

      return data?.mint_count || 0;
    },
    enabled: !!collectionAddress && !!walletAddress,
  });
}
