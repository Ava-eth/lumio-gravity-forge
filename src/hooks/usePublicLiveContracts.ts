import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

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
      
      // Fetch first NFT image for each contract
      const contractsWithImages = await Promise.all(
        (data || []).map(async (contract) => {
          const { data: nftData } = await supabase
            .from('nft_metadata')
            .select('image_url')
            .eq('collection_address', contract.contract_address.toLowerCase())
            .order('token_id', { ascending: true })
            .limit(1)
            .single();
          
          return {
            ...contract,
            first_nft_image: nftData?.image_url || null
          };
        })
      );
      
      console.log('Public live contracts with images:', contractsWithImages);
      return contractsWithImages as PublicLiveContract[];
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
