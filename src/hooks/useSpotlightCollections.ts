import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { createPublicClient, http } from 'viem';
import { gravityAlphaMainnet } from '@/config/wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';

export interface SpotlightCollection {
  id: string;
  contract_address: string;
  contract_name: string;
  display_image: string | null;
  base_uri: string | null;
  total_minted: number;
  max_supply: number;
  user_id: string;
  spotlight_url?: string | null;
  spotlight_action?: string | null;
  spotlight_image?: string | null;
  spotlight_type?: string;
  spotlight_title?: string | null;
  spotlight_description?: string | null;
  spotlight_button_text?: string | null;
  is_verified?: boolean;
  users?: {
    display_name: string | null;
    wallet_address: string;
    is_verified_creator?: boolean;
  };
}

export function useSpotlightCollections() {
  return useQuery({
    queryKey: ['spotlight-collections'],
    queryFn: async (): Promise<SpotlightCollection[]> => {
      const { data, error } = await supabase
        .from('user_contracts')
        .select(`
          id,
          contract_address,
          contract_name,
          display_image,
          base_uri,
          total_minted,
          max_supply,
          user_id,
          spotlight_url,
          spotlight_action,
          spotlight_image,
          spotlight_type,
          spotlight_title,
          spotlight_description,
          spotlight_button_text,
          is_verified,
          users!user_contracts_user_id_fkey (
            display_name,
            wallet_address,
            is_verified_creator
          )
        `)
        .eq('is_spotlight', true)
        .eq('is_public', true)
        .order('spotlight_priority', { ascending: false })
        .limit(10);
      
      if (error) throw error;
      
      // Create public client for blockchain reads
      const publicClient = createPublicClient({
        chain: gravityAlphaMainnet,
        transport: http()
      });
      
      // Read total minted from blockchain for each collection
      const collectionsWithBlockchainData = await Promise.all(
        (data || []).map(async (collection) => {
          let totalMinted = collection.total_minted; // fallback to DB value
          try {
            const tokenCounter = await publicClient.readContract({
              address: collection.contract_address as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: 'tokenCounter'
            });
            totalMinted = Number(tokenCounter);
          } catch (err) {
            console.error(`Failed to read tokenCounter for ${collection.contract_address}:`, err);
          }
          
          return {
            ...collection,
            total_minted: totalMinted
          };
        })
      );
      
      return collectionsWithBlockchainData;
    },
    refetchInterval: 30000,
  });
}
