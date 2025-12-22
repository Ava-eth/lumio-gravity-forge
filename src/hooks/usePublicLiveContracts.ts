import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { createPublicClient, http } from 'viem';
import { gravityChain } from '@/config/wagmi';
import { NFT_COLLECTION_ABI } from '@/config/contracts';

const DEBUG = import.meta.env.DEV && false;

// Contracts that are public but should only be accessible via spotlight (not shown in list)
const SPOTLIGHT_ONLY_CONTRACTS = [
  '0xe869068f5ebf5796a98a22007f1a0786e015734c', // LUMIO OG Seal
].map(addr => addr.toLowerCase());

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
  display_priority?: number;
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
      DEBUG && console.log('Fetching public live contracts...');
      
      const { data, error } = await supabase
        .rpc('get_public_live_contracts');
      
      if (error) {
        DEBUG && console.error('Error fetching public live contracts:', error);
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
            DEBUG && console.error(`Failed to read tokenCounter for ${contract.contract_address}:`, err);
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
      
      DEBUG && console.log('Public live contracts with blockchain data:', contractsWithData);
      
      return contractsWithData as PublicLiveContract[];
    },
    refetchInterval: 3600000, // 1 hour
    staleTime: 3500000,
  });

  // Filter out spotlight-only contracts for the public display list
  const visibleContracts = publicContracts.filter(
    contract => !SPOTLIGHT_ONLY_CONTRACTS.includes(contract.contract_address.toLowerCase())
  );

  return {
    publicContracts: visibleContracts, // Filtered list for display
    allPublicContracts: publicContracts, // All contracts including spotlight-only (for direct access)
    loading: isLoading,
    error,
    refetch
  };
}
