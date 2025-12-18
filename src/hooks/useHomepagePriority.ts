import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAllCollectionStats } from './useAllCollectionStats';
import { useMemo } from 'react';

interface HomepagePrioritySetting {
  contract_address: string;
  homepage_priority: number;
  is_featured: boolean;
}

/**
 * Hook to fetch homepage priority settings from database
 * Returns both Lumio Factory and External collection priorities
 */
export function useHomepagePrioritySettings() {
  // Fetch Lumio Factory priorities
  // Note: homepage_priority column added via migration 20251218_external_collection_display_settings.sql
  const { data: lumioPriorities } = useQuery({
    queryKey: ['homepage-lumio-priorities'],
    queryFn: async () => {
      // Use raw SQL query to avoid type issues with new column
      const { data, error } = await supabase
        .from('user_contracts')
        .select('contract_address, homepage_priority, is_featured' as any)
        .gt('homepage_priority' as any, 0) as any;

      if (error) {
        console.warn('Error fetching Lumio homepage priorities:', error.message);
        return [];
      }

      return (data || []) as HomepagePrioritySetting[];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch External collection priorities
  // Note: external_collection_settings table created via migration
  const { data: externalPriorities } = useQuery({
    queryKey: ['homepage-external-priorities'],
    queryFn: async () => {
      // Direct REST API call to avoid Supabase type system
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL || 'https://qgpfqigfgnlexepgkncd.supabase.co'}/rest/v1/external_collection_settings?select=contract_address,homepage_priority,is_featured`,
        {
          headers: {
            'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFncGZxaWdmZ25sZXhlcGdrbmNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg1ODA0MjUsImV4cCI6MjA3NDE1NjQyNX0.X7njaPdVz9np7IB-aoFBaZtnUWHYga_j1hmzqyZmV7E',
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        // Table might not exist yet
        console.warn('Error fetching external homepage priorities:', response.statusText);
        return [];
      }

      const data = await response.json();
      return (data || []) as HomepagePrioritySetting[];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Create a combined priority map
  const priorityMap = useMemo(() => {
    const map = new Map<string, HomepagePrioritySetting>();
    
    (lumioPriorities || []).forEach(p => {
      map.set(p.contract_address.toLowerCase(), p);
    });
    
    (externalPriorities || []).forEach(p => {
      map.set(p.contract_address.toLowerCase(), p);
    });
    
    return map;
  }, [lumioPriorities, externalPriorities]);

  return {
    priorityMap,
    lumioPriorities: lumioPriorities || [],
    externalPriorities: externalPriorities || [],
  };
}

/**
 * Enhanced hook that combines all collections with their homepage priority settings
 * Collections are sorted by priority (highest first), then by creation date
 */
export function useAllCollectionStatsWithPriority() {
  const { data: collections, isLoading, error } = useAllCollectionStats();
  const { priorityMap } = useHomepagePrioritySettings();

  const collectionsWithPriority = useMemo(() => {
    if (!collections) return [];

    return collections.map(col => {
      const priority = priorityMap.get(col.collection_address.toLowerCase());
      return {
        ...col,
        homepage_priority: priority?.homepage_priority || 0,
        is_homepage_featured: priority?.is_featured || false,
      };
    });
  }, [collections, priorityMap]);

  // Sort collections by priority (highest first)
  const sortedByPriority = useMemo(() => {
    return [...collectionsWithPriority].sort((a, b) => {
      // First sort by homepage_priority (descending)
      if (b.homepage_priority !== a.homepage_priority) {
        return b.homepage_priority - a.homepage_priority;
      }
      // Then by featured status
      if (b.is_homepage_featured !== a.is_homepage_featured) {
        return b.is_homepage_featured ? 1 : -1;
      }
      // Then by creation date (newest first)
      const dateA = new Date(a.deployed_at || a.created_at || 0).getTime();
      const dateB = new Date(b.deployed_at || b.created_at || 0).getTime();
      return dateB - dateA;
    });
  }, [collectionsWithPriority]);

  return {
    data: sortedByPriority,
    dataUnsorted: collectionsWithPriority,
    isLoading,
    error,
    priorityMap,
  };
}

/**
 * Get only collections that have images (for homepage display)
 */
export function useHomepageCollections() {
  const { data, isLoading, error, priorityMap } = useAllCollectionStatsWithPriority();

  const collectionsWithImages = useMemo(() => {
    if (!data) return [];
    return data.filter(c => c.collection_image && c.collection_image.trim() !== '');
  }, [data]);

  // New Collections - sorted by priority first, then date
  const newCollections = useMemo(() => {
    return collectionsWithImages.slice(0, 12);
  }, [collectionsWithImages]);

  // Hot Collections - priority collections first, then by activity score
  const hotCollections = useMemo(() => {
    // Separate priority collections from non-priority ones
    const priorityCollections = collectionsWithImages.filter(c => c.homepage_priority >= 100);
    const otherCollections = collectionsWithImages.filter(c => c.homepage_priority < 100);

    // Sort other collections by activity score
    const activeCollections = otherCollections
      .filter(c => c.total_volume > 0 || c.total_sales > 0 || (typeof c.floor_price === 'number' && c.floor_price > 0))
      .sort((a, b) => {
        const scoreA = (a.total_volume || 0) + (a.floor_price || 0) * 10 + (a.total_sales || 0);
        const scoreB = (b.total_volume || 0) + (b.floor_price || 0) * 10 + (b.total_sales || 0);
        return scoreB - scoreA;
      });

    // Combine: priority collections first, then active collections
    const combined = [...priorityCollections, ...activeCollections];
    const uniqueAddresses = new Set<string>();
    const uniqueCollections = combined.filter(c => {
      if (uniqueAddresses.has(c.collection_address.toLowerCase())) return false;
      uniqueAddresses.add(c.collection_address.toLowerCase());
      return true;
    });

    // If not enough, fill with random collections that have images
    if (uniqueCollections.length < 12) {
      const remainingCollections = collectionsWithImages
        .filter(c => !uniqueAddresses.has(c.collection_address.toLowerCase()))
        .sort(() => Math.random() - 0.5);
      return [...uniqueCollections, ...remainingCollections].slice(0, 12);
    }

    return uniqueCollections.slice(0, 12);
  }, [collectionsWithImages]);

  return {
    newCollections,
    hotCollections,
    allCollections: collectionsWithImages,
    isLoading,
    error,
  };
}
