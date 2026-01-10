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
      const { data, error } = await supabase.rpc('get_priority_sorted_collections', {
        limit_count: limit,
        offset_count: offset,
      });

      if (error) {
        console.error('Error fetching priority-sorted collections:', error);
        throw error;
      }

      return (data || []) as PrioritySortedCollection[];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes - priority changes are infrequent
    gcTime: 10 * 60 * 1000, // 10 minutes - keep in cache
    refetchInterval: false, // Don't auto-refetch, user can refresh page
    refetchOnWindowFocus: false, // Don't refetch on tab focus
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
