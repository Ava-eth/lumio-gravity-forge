import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { createPublicClient, http } from 'viem';
import { gravityChain, monadChain } from '@/config/chains';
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
  factory_version?: string | null;
  chain_id?: number | null;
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
      
      // Get public contracts
      const { data, error } = await supabase
        .rpc('get_public_live_contracts');
      
      if (error) {
        DEBUG && console.error('Error fetching public live contracts:', error);
        throw error;
      }

      // Also fetch LP-enabled collections that might not be "public"
      const { data: lpCollections } = await supabase
        .from('user_contracts')
        .select(`
          id,
          contract_address,
          contract_name,
          contract_symbol,
          max_supply,
          mint_price,
          total_minted,
          deployed_at,
          is_verified,
          base_uri,
          display_image,
          mint_start_date,
          mint_end_date,
          is_featured,
          display_priority,
          lp_minting_enabled,
          lp_cost,
          user_id
        `)
        .eq('lp_minting_enabled', true)
        .gt('lp_cost', 0);

      // Get creator info for LP collections
      const lpCollectionsWithCreator = await Promise.all(
        (lpCollections || []).map(async (lpc) => {
          const { data: user } = await supabase
            .from('users')
            .select('wallet_address, display_name, avatar_url, is_verified_creator')
            .eq('id', lpc.user_id)
            .single();
          
          return {
            contract_id: lpc.id,
            contract_address: lpc.contract_address,
            contract_name: lpc.contract_name,
            contract_symbol: lpc.contract_symbol,
            max_supply: lpc.max_supply,
            mint_price: lpc.mint_price,
            total_minted: lpc.total_minted,
            deployed_at: lpc.deployed_at,
            is_verified: lpc.is_verified,
            base_uri: lpc.base_uri,
            display_image: lpc.display_image,
            creator_wallet: user?.wallet_address || '',
            creator_name: user?.display_name || '',
            creator_avatar: user?.avatar_url || '',
            is_verified_creator: user?.is_verified_creator || false,
            mint_start_date: lpc.mint_start_date,
            mint_end_date: lpc.mint_end_date,
            is_featured: lpc.is_featured,
            display_priority: lpc.display_priority,
            lp_minting_enabled: lpc.lp_minting_enabled,
            lp_cost: lpc.lp_cost,
          };
        })
      );

      // Merge and dedupe by contract_address
      const allContracts = [...(data || [])];
      const existingAddresses = new Set(allContracts.map(c => c.contract_address.toLowerCase()));
      
      for (const lpc of lpCollectionsWithCreator) {
        if (!existingAddresses.has(lpc.contract_address.toLowerCase())) {
          allContracts.push(lpc as any);
        }
      }

      // ✨ Filter to only verified collections (frontend safety check)
      // The database function also filters, but this ensures unverified don't slip through
      const verifiedContracts = allContracts.filter(c => c.is_verified === true);

      // Batch-fetch chain_id for each contract (the RPC may not include it).
      // Without this, Monad/Base collections fall back to Gravity RPC and show
      // "no mint phases" / "no price" on the Live page.
      const addressesLower = verifiedContracts.map(c => c.contract_address.toLowerCase());
      const chainIdByAddress = new Map<string, number>();
      if (addressesLower.length > 0) {
        const { data: chainRows } = await supabase
          .from('user_contracts')
          .select('contract_address, chain_id')
          .in('contract_address', addressesLower);
        for (const row of chainRows || []) {
          if (row?.contract_address && row?.chain_id) {
            chainIdByAddress.set(row.contract_address.toLowerCase(), row.chain_id);
          }
        }
      }
      
      // Create public clients for both chains
      const gravityClient = createPublicClient({
        chain: gravityChain,
        transport: http()
      });
      const monadClient = createPublicClient({
        chain: monadChain as any,
        transport: http(monadChain.rpcUrls.default.http[0])
      });
      
      // Fetch blockchain data and first NFT image for each contract
      const contractsWithData = await Promise.all(
        verifiedContracts.map(async (contract) => {
          // Read total minted from blockchain - use correct chain client
          // Resolve chain_id from RPC field, batch lookup, then default to Gravity
          const contractChainId =
            (contract as any).chain_id
            || chainIdByAddress.get(contract.contract_address.toLowerCase())
            || gravityChain.id;
          const client = contractChainId === monadChain.id ? monadClient : gravityClient;
          let totalMinted = contract.total_minted;
          try {
            const tokenCounter = await client.readContract({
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
            first_nft_image: nftData?.image_url || null,
            chain_id: contractChainId || gravityChain.id,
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
