import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { createPublicClient, http } from 'viem';
import { gravityChain } from '@/config/wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';

export interface SpotlightItem {
  id: string;
  type: 'collection' | 'advertisement';
  priority: number;
  
  // Collection data (if type === 'collection')
  collection?: {
    id: string;
    contract_address: string;
    contract_name: string;
    display_image: string | null;
    base_uri: string | null;
    total_minted: number;
    max_supply: number;
    is_verified: boolean;
    user_id: string;
    users?: {
      display_name: string | null;
      wallet_address: string;
      is_verified_creator?: boolean;
    };
  };
  
  // Advertisement data (if type === 'advertisement')
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
  button_text?: string | null;
  target_url?: string | null;
}

export function useSpotlightCollections() {
  return useQuery({
    queryKey: ['spotlight-collections'],
    queryFn: async (): Promise<SpotlightItem[]> => {
      // Fetch spotlight items with collection data
      const { data, error } = await supabase
        .from('spotlight_items')
        .select(`
          id,
          type,
          priority,
          title,
          description,
          image_url,
          button_text,
          target_url,
          collection_id,
          user_contracts!spotlight_items_collection_id_fkey (
            id,
            contract_address,
            contract_name,
            display_image,
            base_uri,
            total_minted,
            max_supply,
            is_verified,
            user_id,
            users!user_contracts_user_id_fkey (
              display_name,
              wallet_address,
              is_verified_creator
            )
          )
        `)
        .eq('is_active', true)
        .order('priority', { ascending: false })
        .limit(10);
      
      if (error) throw error;
      
      // Create public client for blockchain reads
      const publicClient = createPublicClient({
        chain: gravityChain,
        transport: http()
      });
      
      // Process items and read blockchain data for collections
      const processedItems = await Promise.all(
        (data || []).map(async (item: any) => {
          if (item.type === 'collection' && item.user_contracts) {
            const collection = item.user_contracts;
            let totalMinted = collection.total_minted;
            
            // Try to read from blockchain
            try {
              const tokenCounter = await publicClient.readContract({
                address: collection.contract_address as `0x${string}`,
                abi: NFT_COLLECTION_ABI,
                functionName: 'tokenCounter'
              } as any);
              totalMinted = Number(tokenCounter);
            } catch (err) {
              console.error(`Failed to read tokenCounter for ${collection.contract_address}:`, err);
            }
            
            return {
              id: item.id,
              type: 'collection' as const,
              priority: item.priority,
              collection: {
                ...collection,
                total_minted: totalMinted
              }
            };
          } else {
            // Advertisement
            return {
              id: item.id,
              type: 'advertisement' as const,
              priority: item.priority,
              title: item.title,
              description: item.description,
              image_url: item.image_url,
              button_text: item.button_text,
              target_url: item.target_url
            };
          }
        })
      );
      
      return processedItems;
    },
    refetchInterval: 30000,
  });
}
