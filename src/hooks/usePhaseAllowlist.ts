import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useWallet } from './useWallet';
import { useToast } from './use-toast';

export interface CollectionPhase {
  id: string;
  contract_address: string;
  phase_id: number;
  phase_name: string;
  price: number;
  max_per_wallet: number;
  max_supply: number;
  start_time: string | null;
  end_time: string | null;
  is_active: boolean;
  requires_allowlist: boolean;
  total_minted: number;
  created_at: string;
  updated_at: string;
}

export interface PhaseAllowlistEntry {
  id: string;
  contract_address: string;
  phase_id: number;
  wallet_address: string;
  added_by_wallet: string;
  notes: string | null;
  created_at: string;
}

export interface WalletEligibility {
  phase_id: number;
  phase_name: string;
  price: number;
  is_active: boolean;
  requires_allowlist: boolean;
  is_allowlisted: boolean;
}

/**
 * Hook for managing V3 collection phases and allowlists in the database
 * This syncs with on-chain data for fast reads and bulk operations
 */
export function usePhaseAllowlist(contractAddress?: string) {
  const { address } = useWallet();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const normalizedAddress = contractAddress?.toLowerCase();

  // Get all phases for a collection (cached from blockchain)
  const {
    data: phases = [],
    isLoading: phasesLoading,
    refetch: refetchPhases
  } = useQuery({
    queryKey: ['collection-phases', normalizedAddress],
    queryFn: async () => {
      if (!normalizedAddress) return [];
      
      const { data, error } = await supabase
        .from('collection_phases')
        .select('*')
        .eq('contract_address', normalizedAddress)
        .order('phase_id', { ascending: true });
      
      if (error) throw error;
      return data as CollectionPhase[];
    },
    enabled: !!normalizedAddress,
    staleTime: 30000, // 30 seconds
  });

  // Get allowlist entries for a specific phase
  const usePhaseAllowlistEntries = (phaseId?: number) => {
    return useQuery({
      queryKey: ['phase-allowlist', normalizedAddress, phaseId],
      queryFn: async () => {
        if (!normalizedAddress || phaseId === undefined) return [];
        
        const { data, error } = await supabase
          .from('phase_allowlist')
          .select('*')
          .eq('contract_address', normalizedAddress)
          .eq('phase_id', phaseId)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        return data as PhaseAllowlistEntry[];
      },
      enabled: !!normalizedAddress && phaseId !== undefined,
      staleTime: 30000,
    });
  };

  // Check if current wallet is eligible for each phase
  const {
    data: eligibility = [],
    isLoading: eligibilityLoading,
    refetch: refetchEligibility
  } = useQuery({
    queryKey: ['wallet-eligibility', normalizedAddress, address],
    queryFn: async () => {
      if (!normalizedAddress || !address) return [];
      
      const { data, error } = await supabase
        .rpc('get_wallet_eligible_phases', {
          contract_addr: normalizedAddress,
          wallet_addr: address.toLowerCase()
        });
      
      if (error) throw error;
      return data as WalletEligibility[];
    },
    enabled: !!normalizedAddress && !!address,
    staleTime: 30000,
  });

  // Get allowlist count for a phase
  const useAllowlistCount = (phaseId?: number) => {
    return useQuery({
      queryKey: ['phase-allowlist-count', normalizedAddress, phaseId],
      queryFn: async () => {
        if (!normalizedAddress || phaseId === undefined) return 0;
        
        const { data, error } = await supabase
          .rpc('get_phase_allowlist_count', {
            contract_addr: normalizedAddress,
            phase: phaseId
          });
        
        if (error) throw error;
        return data as number;
      },
      enabled: !!normalizedAddress && phaseId !== undefined,
    });
  };

  // Upsert phase (create or update)
  const upsertPhaseMutation = useMutation({
    mutationFn: async (phase: Omit<CollectionPhase, 'id' | 'created_at' | 'updated_at'>) => {
      const { data, error } = await supabase
        .from('collection_phases')
        .upsert({
          contract_address: phase.contract_address.toLowerCase(),
          phase_id: phase.phase_id,
          phase_name: phase.phase_name,
          price: phase.price,
          max_per_wallet: phase.max_per_wallet,
          max_supply: phase.max_supply,
          start_time: phase.start_time,
          end_time: phase.end_time,
          is_active: phase.is_active,
          requires_allowlist: phase.requires_allowlist,
          total_minted: phase.total_minted,
        }, {
          onConflict: 'contract_address,phase_id'
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['collection-phases', normalizedAddress] });
      toast({
        title: "Phase saved",
        description: "Phase configuration has been cached in database",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to save phase",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Add single address to allowlist
  const addToAllowlistMutation = useMutation({
    mutationFn: async ({ phaseId, walletAddress, notes }: { phaseId: number; walletAddress: string; notes?: string }) => {
      if (!address) throw new Error('Wallet not connected');
      
      const { data, error } = await supabase
        .from('phase_allowlist')
        .insert({
          contract_address: normalizedAddress,
          phase_id: phaseId,
          wallet_address: walletAddress.toLowerCase(),
          added_by_wallet: address.toLowerCase(),
          notes: notes || null,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['phase-allowlist', normalizedAddress, variables.phaseId] });
      queryClient.invalidateQueries({ queryKey: ['phase-allowlist-count', normalizedAddress, variables.phaseId] });
      toast({
        title: "Address added",
        description: "Wallet has been added to the phase allowlist",
      });
    },
    onError: (error: any) => {
      if (error.code === '23505') {
        toast({
          title: "Already exists",
          description: "This address is already on the allowlist",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Failed to add address",
          description: error.message,
          variant: "destructive",
        });
      }
    },
  });

  // Bulk add addresses to allowlist
  const bulkAddToAllowlistMutation = useMutation({
    mutationFn: async ({ phaseId, addresses }: { phaseId: number; addresses: string[] }) => {
      if (!address) throw new Error('Wallet not connected');
      
      const { data, error } = await supabase
        .rpc('bulk_add_phase_allowlist', {
          contract_addr: normalizedAddress,
          phase: phaseId,
          addresses: addresses.map(a => a.toLowerCase()),
          added_by: address.toLowerCase()
        });
      
      if (error) throw error;
      return data as number;
    },
    onSuccess: (count, variables) => {
      queryClient.invalidateQueries({ queryKey: ['phase-allowlist', normalizedAddress, variables.phaseId] });
      queryClient.invalidateQueries({ queryKey: ['phase-allowlist-count', normalizedAddress, variables.phaseId] });
      toast({
        title: "Addresses added",
        description: `${count} addresses added to the allowlist`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to add addresses",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Remove address from allowlist
  const removeFromAllowlistMutation = useMutation({
    mutationFn: async ({ phaseId, walletAddress }: { phaseId: number; walletAddress: string }) => {
      const { error } = await supabase
        .from('phase_allowlist')
        .delete()
        .eq('contract_address', normalizedAddress)
        .eq('phase_id', phaseId)
        .eq('wallet_address', walletAddress.toLowerCase());
      
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['phase-allowlist', normalizedAddress, variables.phaseId] });
      queryClient.invalidateQueries({ queryKey: ['phase-allowlist-count', normalizedAddress, variables.phaseId] });
      toast({
        title: "Address removed",
        description: "Wallet has been removed from the phase allowlist",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to remove address",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Clear entire phase allowlist
  const clearPhaseAllowlistMutation = useMutation({
    mutationFn: async (phaseId: number) => {
      const { error } = await supabase
        .from('phase_allowlist')
        .delete()
        .eq('contract_address', normalizedAddress)
        .eq('phase_id', phaseId);
      
      if (error) throw error;
    },
    onSuccess: (_, phaseId) => {
      queryClient.invalidateQueries({ queryKey: ['phase-allowlist', normalizedAddress, phaseId] });
      queryClient.invalidateQueries({ queryKey: ['phase-allowlist-count', normalizedAddress, phaseId] });
      toast({
        title: "Allowlist cleared",
        description: "All addresses have been removed from this phase",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to clear allowlist",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    // Data
    phases,
    eligibility,
    
    // Loading states
    phasesLoading,
    eligibilityLoading,
    
    // Refetch
    refetchPhases,
    refetchEligibility,
    
    // Hooks for specific phase data
    usePhaseAllowlistEntries,
    useAllowlistCount,
    
    // Mutations
    upsertPhase: upsertPhaseMutation.mutate,
    upsertPhaseAsync: upsertPhaseMutation.mutateAsync,
    isUpsertingPhase: upsertPhaseMutation.isPending,
    
    addToAllowlist: addToAllowlistMutation.mutate,
    addToAllowlistAsync: addToAllowlistMutation.mutateAsync,
    isAddingToAllowlist: addToAllowlistMutation.isPending,
    
    bulkAddToAllowlist: bulkAddToAllowlistMutation.mutate,
    bulkAddToAllowlistAsync: bulkAddToAllowlistMutation.mutateAsync,
    isBulkAdding: bulkAddToAllowlistMutation.isPending,
    
    removeFromAllowlist: removeFromAllowlistMutation.mutate,
    removeFromAllowlistAsync: removeFromAllowlistMutation.mutateAsync,
    isRemovingFromAllowlist: removeFromAllowlistMutation.isPending,
    
    clearPhaseAllowlist: clearPhaseAllowlistMutation.mutate,
    clearPhaseAllowlistAsync: clearPhaseAllowlistMutation.mutateAsync,
    isClearingAllowlist: clearPhaseAllowlistMutation.isPending,
  };
}
