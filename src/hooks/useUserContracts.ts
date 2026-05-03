import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { useToast } from './use-toast';
import { createPublicClient, http } from 'viem';
import { useAccount } from 'wagmi';
import { gravityChain, monadChain } from '@/config/chains';
import { NFT_COLLECTION_ABI } from '@/config/contracts';

const DEBUG = import.meta.env.DEV && false;

export interface UserContract {
  contract_id: string;
  contract_address: string;
  contract_name: string;
  contract_symbol: string;
  max_supply: number;
  mint_price: number;
  total_minted: number;
  total_nfts_created: number;
  deployed_at: string;
  is_verified: boolean;
  is_public?: boolean;
  base_uri?: string;
  display_image?: string | null;
  banner_image?: string | null;
  mint_start_date?: string | null;
  mint_end_date?: string | null;
  is_featured?: boolean;
  factory_version?: 'V2' | 'V3' | null;
  chain_id?: number | null;
}

export function useUserContracts() {
  const { address } = useWallet();
  const { chain } = useAccount();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get user's deployed contracts
  const {
    data: contracts = [],
    isLoading,
    error
  } = useQuery({
    queryKey: ['user-contracts', address],
    queryFn: async () => {
      if (!address) return [];
      
      DEBUG && console.log('useUserContracts: Fetching contracts for address:', address);
      
      const { data, error } = await supabase
        .rpc('get_user_contracts_with_stats', { user_wallet: address });
      
      if (error) {
        DEBUG && console.error('useUserContracts: Error fetching contracts:', error);
        throw error;
      }
      
      DEBUG && console.log('useUserContracts: Fetched contracts:', data);
      
      // Create public clients per chain
      const { baseChain } = await import('@/config/chains');
      const clients: Record<number, ReturnType<typeof createPublicClient>> = {
        [gravityChain.id]: createPublicClient({ chain: gravityChain, transport: http() }),
        [monadChain.id]: createPublicClient({ chain: monadChain as any, transport: http(monadChain.rpcUrls.default.http[0]) }),
        [baseChain.id]: createPublicClient({ chain: baseChain as any, transport: http() }),
      };

      const isValidAddress = (addr: string): boolean => /^0x[a-fA-F0-9]{40}$/.test(addr);

      // Trust DB chain_id; only refresh tokenCounter from that chain
      const contractsWithBlockchainData = await Promise.all(
        (data as unknown as UserContract[]).map(async (contract) => {
          const contractChainId = (contract as any).chain_id || gravityChain.id;
          let totalMinted = contract.total_minted;

          if (!isValidAddress(contract.contract_address)) {
            return { ...contract, total_minted: totalMinted, chain_id: contractChainId };
          }

          const client = clients[contractChainId] || clients[gravityChain.id];
          try {
            const tokenCounter = await client.readContract({
              address: contract.contract_address as `0x${string}`,
              abi: NFT_COLLECTION_ABI,
              functionName: 'tokenCounter',
            } as any);
            totalMinted = Number(tokenCounter);
          } catch (err) {
            DEBUG && console.error(`Failed to read tokenCounter for ${contract.contract_address} on chain ${contractChainId}:`, err);
          }

          return { ...contract, total_minted: totalMinted, chain_id: contractChainId };
        })
      );

      return contractsWithBlockchainData;
    },
    enabled: !!address,
    refetchInterval: 3600000,
    staleTime: 3500000,
  });

  // Get contract details by address
  const getContractDetails = async (contractAddress: string) => {
    const { data, error } = await supabase
      .from('user_contracts')
      .select('*')
      .eq('contract_address', contractAddress.toLowerCase())
      .maybeSingle();
    
    if (error) throw error;
    return data;
  };

  // Update contract stats
  const updateContractStats = useMutation({
    mutationFn: async ({ contractAddress, totalMinted }: { 
      contractAddress: string; 
      totalMinted: number; 
    }) => {
      const { error } = await supabase
        .from('user_contracts')
        .update({ total_minted: totalMinted })
        .eq('contract_address', contractAddress.toLowerCase());
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-contracts'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-nfts'] });
    },
    onError: (error: any) => {
      toast({
        title: "Update failed",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  return {
    contracts,
    isLoading,
    error,
    getContractDetails,
    updateContractStats: updateContractStats.mutate,
    isUpdating: updateContractStats.isPending
  };
}
