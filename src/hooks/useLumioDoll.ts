import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

// Helper to get typed supabase client for new tables
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const getTable = (table: string) => (supabase as any).from(table);

export interface DollLayer {
  id: string;
  layer_level: number;
  lp_cost: number;
  success_rate: number;
  reward_lp: number;
  layer_name: string | null;
  layer_color: string | null;
  is_active: boolean;
}

export interface DollGame {
  id: string;
  wallet_address: string;
  started_at: string;
  ended_at: string | null;
  final_layer: number;
  total_spent: number;
  total_won: number;
  cashed_out: boolean;
  game_state: 'playing' | 'won' | 'lost' | 'cashed_out';
}

export interface AttemptLayerResult {
  success: boolean;
  won: boolean;
  reward_lp?: number;
  message: string;
}

// Fetch doll configuration (layers)
export function useLumioDollConfig() {
  return useQuery({
    queryKey: ['lumio-doll-config'],
    queryFn: async () => {
      const { data, error } = await getTable('lumio_doll_config')
        .select('*')
        .eq('is_active', true)
        .order('layer_level');
      
      if (error) throw error;
      return (data as DollLayer[]) || [];
    },
    staleTime: 300000, // 5 minutes
  });
}

// Fetch user's active game (if any)
export function useActiveDollGame(walletAddress: string | null) {
  return useQuery({
    queryKey: ['lumio-doll-game', walletAddress],
    queryFn: async () => {
      const { data, error } = await getTable('lumio_doll_games')
        .select('*')
        .eq('wallet_address', walletAddress?.toLowerCase())
        .eq('game_state', 'playing')
        .order('started_at', { ascending: false })
        .limit(1)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error; // Ignore "no rows" error
      return data as DollGame | null;
    },
    enabled: !!walletAddress,
  });
}

// Fetch user's game history
export function useDollGameHistory(walletAddress: string | null) {
  return useQuery({
    queryKey: ['lumio-doll-history', walletAddress],
    queryFn: async () => {
      const { data, error } = await getTable('lumio_doll_games')
        .select('*')
        .eq('wallet_address', walletAddress?.toLowerCase())
        .order('started_at', { ascending: false })
        .limit(20);
      
      if (error) throw error;
      return (data as DollGame[]) || [];
    },
    enabled: !!walletAddress,
  });
}

// Start a new game
export function useStartDollGame() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (walletAddress: string) => {
      const { data, error } = await getTable('lumio_doll_games')
        .insert({
          wallet_address: walletAddress.toLowerCase(),
          game_state: 'playing',
          final_layer: 0,
          total_spent: 0,
          total_won: 0,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data as DollGame;
    },
    onSuccess: (_, walletAddress) => {
      queryClient.invalidateQueries({ queryKey: ['lumio-doll-game', walletAddress] });
    },
  });
}

// Update game state
export function useUpdateDollGame() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      gameId, 
      updates 
    }: { 
      gameId: string; 
      updates: Partial<DollGame>;
    }) => {
      const { data, error } = await getTable('lumio_doll_games')
        .update({
          ...updates,
          ended_at: updates.game_state !== 'playing' ? new Date().toISOString() : null,
        })
        .eq('id', gameId)
        .select()
        .single();
      
      if (error) throw error;
      return data as DollGame;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['lumio-doll-game', data.wallet_address] });
      queryClient.invalidateQueries({ queryKey: ['lumio-doll-history', data.wallet_address] });
    },
  });
}

// Attempt a layer (this should ideally be server-side for provably fair randomness)
export function useAttemptLayer() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      gameId, 
      layerLevel, 
      layer,
      currentSpent,
      currentWon,
    }: { 
      gameId: string; 
      layerLevel: number;
      layer: DollLayer;
      currentSpent: number;
      currentWon: number;
    }): Promise<AttemptLayerResult> => {
      // TODO: This should be a server-side function for provably fair randomness
      // For now, we use client-side RNG (not production-ready)
      const randomValue = Math.random() * 100;
      const success = randomValue <= layer.success_rate;
      
      const newSpent = currentSpent + layer.lp_cost;
      const newWon = success ? currentWon + layer.reward_lp : 0;
      const newLayer = success ? layerLevel : layerLevel - 1;
      
      // Determine final game state
      let newState: DollGame['game_state'] = 'playing';
      if (!success) {
        newState = 'lost';
      } else if (layerLevel === 5) { // Max layer reached
        newState = 'won';
      }
      
      const { error } = await getTable('lumio_doll_games')
        .update({
          final_layer: newLayer,
          total_spent: newSpent,
          total_won: success ? newWon : 0,
          game_state: newState,
          ended_at: newState !== 'playing' ? new Date().toISOString() : null,
        })
        .eq('id', gameId);
      
      if (error) throw error;
      
      return {
        success,
        won: success,
        reward_lp: success ? layer.reward_lp : 0,
        message: success 
          ? `Layer ${layerLevel} unlocked! +${layer.reward_lp} LP`
          : `Layer ${layerLevel} failed! You lost all accumulated rewards.`,
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lumio-doll-game'] });
    },
  });
}

// Cash out current game
export function useCashOutDollGame() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ 
      gameId,
      totalWon,
    }: { 
      gameId: string;
      totalWon: number;
    }) => {
      const { data, error } = await getTable('lumio_doll_games')
        .update({
          game_state: 'cashed_out',
          cashed_out: true,
          total_won: totalWon,
          ended_at: new Date().toISOString(),
        })
        .eq('id', gameId)
        .select()
        .single();
      
      if (error) throw error;
      return data as DollGame;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['lumio-doll-game', data.wallet_address] });
      queryClient.invalidateQueries({ queryKey: ['lumio-doll-history', data.wallet_address] });
    },
  });
}
