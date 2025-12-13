import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { createPublicClient, http } from 'viem';
import { gravityChain } from '@/config/wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';

export interface PublicLiveContract {
  contract_id: string;
  contract_address: string;
  contract_name: string;
  contract_symbol: string;
  max_supply: number;
  mint_price: number;
  total_minted: number;
  deployed_at: string;
  is_verified: boolean;
  base_uri: string;
  creator_wallet: string;
  creator_name: string;
  creator_avatar: string;
  is_verified_creator: boolean;
  display_image?: string | null;
  first_nft_image?: string;
  mint_start_date?: string | null;
  mint_end_date?: string | null;
  is_featured?: boolean;
}

export function usePublicLiveContracts() {
  const {
    data: publicContracts = [],
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['public-live-contracts'],
    queryFn: async () => {
      console.log('Fetching public live contracts...');
      
      const { data, error } = await supabase
        .rpc('get_public_live_contracts');
      
      if (error) {
        console.error('Error fetching public live contracts:', error);
        throw error;
      }
      
      // Create public client for blockchain reads
      const publicClient = createPublicClient({
        chain: gravityChain,
        transport: http()
      });
      
      // Fetch blockchain data and first NFT image for each contract
      const contractsWithData = await Promise.all(
        (data || []).map(async (contract) => {
          // Read total minted from blockchain
          let totalMinted = contract.total_minted; // fallback to DB value
          try {
            const tokenCounter = await publicClient.readContract({
              address: contract.contract_address as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: 'tokenCounter'
            } as any);
            totalMinted = Number(tokenCounter);
          } catch (err) {
            console.error(`Failed to read tokenCounter for ${contract.contract_address}:`, err);
          }
          
          // Fetch first NFT image
          const { data: nftData } = await supabase
            .from('nft_metadata')
            .select('image_url')
            .eq('collection_address', contract.contract_address.toLowerCase())
            .order('token_id', { ascending: true })
            .limit(1)
            .single();
          
          return {
            ...contract,
            total_minted: totalMinted,
            first_nft_image: nftData?.image_url || null
          };
        })
      );
      
      console.log('Public live contracts with blockchain data:', contractsWithData);
      return contractsWithData as PublicLiveContract[];
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  return {
    publicContracts,
    loading: isLoading,
    error,
    refetch
  };
}
