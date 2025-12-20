import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface PrioritySortedCreator {
  id: string;
  wallet_address: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  twitter_url: string | null;
  discord_username: string | null;
  website_url: string | null;
  galxe_passport_verified: boolean;
  collections_deployed: number;
  creator_profile_priority: number;
  created_at: string;
}

export interface PrioritySortedCollection {
  contract_id: string;
  contract_address: string;
  contract_name: string;
  creator_wallet: string;
  creator_username: string | null;
  is_public: boolean;
  is_featured: boolean;
  collection_page_priority: number;
  deployed_at: string;
  total_supply: number | null;
}

/**
 * Fetches creators sorted by priority (Official > Featured > Community)
 * 
 * Priority tiers:
 * - 1000+: Lumio Official Creators
 * - 100-999: Featured Creators
 * - 0-99: Community Creators
 * 
 * Within each tier, creators are sorted by verification status, 
 * number of collections deployed, and creation date.
 */
export function usePrioritySortedCreators(limit = 50, offset = 0) {
  return useQuery({
    queryKey: ['priority-sorted-creators', limit, offset],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_priority_sorted_creators', {
        limit_count: limit,
        offset_count: offset,
      });

      if (error) {
        console.error('Error fetching priority-sorted creators:', error);
        throw error;
      }

      return (data || []) as PrioritySortedCreator[];
    },
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}

/**
 * Fetches collections sorted by marketplace priority (Official > Featured > Community)
 * Combines both Lumio Factory collections and External collections
 * 
 * Priority tiers:
 * - 1000+: Lumio Official Collections
 * - 100-999: Featured Collections
 * - 0-99: Community Collections
 * 
 * Within each tier, collections are sorted by featured status and deployment date.
 */
export function usePrioritySortedCollections(limit = 50, offset = 0) {
  return useQuery({
    queryKey: ['priority-sorted-collections', limit, offset],
    queryFn: async () => {
      // Fetch from both Lumio Factory (user_contracts) and External collections
      const [lumioResult, externalResult] = await Promise.all([
        // Lumio Factory collections - use RPC if available, else direct query
        supabase.rpc('get_priority_sorted_collections', {
          limit_count: limit,
          offset_count: offset,
        }).catch(() => 
          // Fallback to direct query if RPC doesn't exist
          supabase
            .from('user_contracts')
            .select('id, contract_address, contract_name, collection_page_priority, is_featured, deployed_at, users!inner(wallet_address, username)')
            .eq('is_public', true)
            .order('collection_page_priority', { ascending: false })
            .order('deployed_at', { ascending: false })
            .range(offset, offset + limit - 1)
        ),
        // External collections
        supabase
          .from('external_collection_settings')
          .select('id, contract_address, collection_name, collection_page_priority, is_featured, created_at')
          .order('collection_page_priority', { ascending: false })
          .order('created_at', { ascending: false })
      ]);

      // Process Lumio collections
      const lumioData = lumioResult.data || [];
      const lumioCollections: PrioritySortedCollection[] = lumioData.map((item: any) => ({
        contract_id: item.id || item.contract_id,
        contract_address: item.contract_address,
        contract_name: item.contract_name,
        creator_wallet: item.creator_wallet || (item.users as any)?.wallet_address || '',
        creator_username: item.creator_username || (item.users as any)?.username || null,
        is_public: true,
        is_featured: item.is_featured || false,
        collection_page_priority: item.collection_page_priority || 0,
        deployed_at: item.deployed_at || item.created_at,
        total_supply: item.total_supply || null,
        collection_type: 'lumio' as const,
      }));

      // Process External collections
      const externalData = externalResult.data || [];
      const externalCollections: PrioritySortedCollection[] = externalData.map((item: any) => ({
        contract_id: item.id,
        contract_address: item.contract_address,
        contract_name: item.collection_name,
        creator_wallet: item.deployer_address || '',
        creator_username: null,
        is_public: true,
        is_featured: item.is_featured || false,
        collection_page_priority: item.collection_page_priority || 0,
        deployed_at: item.created_at,
        total_supply: null,
        collection_type: 'external' as const,
      }));

      // Combine and sort by priority
      const allCollections = [...lumioCollections, ...externalCollections].sort((a, b) => {
        // Sort by priority first (higher priority first)
        if (a.collection_page_priority !== b.collection_page_priority) {
          return b.collection_page_priority - a.collection_page_priority;
        }
        // Then by deployed_at date (newest first)
        return new Date(b.deployed_at).getTime() - new Date(a.deployed_at).getTime();
      });

      return allCollections.slice(0, limit);
    },
    staleTime: 3500000,
    refetchInterval: 3600000, // 1 hour
  });
}

/**
 * Helper function to get the priority tier label for display
 */
export function getPriorityTierLabel(priority: number): string {
  if (priority >= 1000) return 'Official';
  if (priority >= 100) return 'Featured';
  return 'Community';
}

/**
 * Helper function to get the priority tier badge variant
 */
export function getPriorityTierVariant(priority: number): 'default' | 'secondary' | 'outline' {
  if (priority >= 1000) return 'default';
  if (priority >= 100) return 'secondary';
  return 'outline';
}
