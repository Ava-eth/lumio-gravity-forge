import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAllCollectionStatsDB } from './useAllCollectionStatsDB';
import { useMemo } from 'react';

interface SectionPrioritySetting {
  contract_address: string;
  priority: number;
}

interface HeroCarouselCollection {
  contract_address: string;
  priority: number;
  banner_image?: string;
}

/**
 * Hook to fetch collections for the Hero Carousel
 * Returns collections with hero_priority set, sorted by priority (lowest first = top position)
 * Includes banner_image for custom hero banners
 */
export function useHeroCarouselPriority() {
  return useQuery({
    queryKey: ['homepage-hero-carousel'],
    queryFn: async () => {
      const [lumioResult, externalResult] = await Promise.all([
        supabase
          .from('user_contracts')
          .select('contract_address, hero_priority, banner_image')
          .not('hero_priority', 'is', null)
          .order('hero_priority', { ascending: true }),
        supabase
          .from('external_collection_settings')
          .select('contract_address, hero_priority, banner_image')
          .not('hero_priority', 'is', null)
          .order('hero_priority', { ascending: true }),
      ]);

      const lumio = (lumioResult.data || []).map(d => ({
        contract_address: d.contract_address,
        priority: d.hero_priority!,
        banner_image: d.banner_image || undefined,
      }));
      const external = (externalResult.data || []).map(d => ({
        contract_address: d.contract_address,
        priority: d.hero_priority!,
        banner_image: d.banner_image || undefined,
      }));

      return [...lumio, ...external].sort((a, b) => a.priority - b.priority) as HeroCarouselCollection[];
    },
    staleTime: 10 * 60 * 1000, // 10 minutes - priorities rarely change
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook to fetch collections for the New Collections carousel
 * Returns collections with new_priority set, sorted by priority (lowest first = top position)
 */
export function useNewCollectionsPriority() {
  return useQuery({
    queryKey: ['homepage-new-collections'],
    queryFn: async () => {
      // Fetch from both tables
      const [lumioResult, externalResult] = await Promise.all([
        supabase
          .from('user_contracts')
          .select('contract_address, new_priority')
          .not('new_priority', 'is', null)
          .order('new_priority', { ascending: true }),
        supabase
          .from('external_collection_settings')
          .select('contract_address, new_priority')
          .not('new_priority', 'is', null)
          .order('new_priority', { ascending: true }),
      ]);

      const lumio = (lumioResult.data || []).map(d => ({
        contract_address: d.contract_address,
        priority: d.new_priority!,
      }));
      const external = (externalResult.data || []).map(d => ({
        contract_address: d.contract_address,
        priority: d.new_priority!,
      }));

      // Combine and sort by priority
      return [...lumio, ...external].sort((a, b) => a.priority - b.priority);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes - priorities rarely change
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook to fetch collections for the Hot Collections carousel
 * Returns collections with hot_priority set, sorted by priority (lowest first = top position)
 */
export function useHotCollectionsPriority() {
  return useQuery({
    queryKey: ['homepage-hot-collections'],
    queryFn: async () => {
      const [lumioResult, externalResult] = await Promise.all([
        supabase
          .from('user_contracts')
          .select('contract_address, hot_priority')
          .not('hot_priority', 'is', null)
          .order('hot_priority', { ascending: true }),
        supabase
          .from('external_collection_settings')
          .select('contract_address, hot_priority')
          .not('hot_priority', 'is', null)
          .order('hot_priority', { ascending: true }),
      ]);

      const lumio = (lumioResult.data || []).map(d => ({
        contract_address: d.contract_address,
        priority: d.hot_priority!,
      }));
      const external = (externalResult.data || []).map(d => ({
        contract_address: d.contract_address,
        priority: d.hot_priority!,
      }));

      return [...lumio, ...external].sort((a, b) => a.priority - b.priority);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes - priorities rarely change
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook to fetch collections for the Stats Table
 * Returns collections with stats_priority set, sorted by priority (lowest first = top position)
 */
export function useStatsCollectionsPriority() {
  return useQuery({
    queryKey: ['homepage-stats-collections'],
    queryFn: async () => {
      const [lumioResult, externalResult] = await Promise.all([
        supabase
          .from('user_contracts')
          .select('contract_address, stats_priority')
          .not('stats_priority', 'is', null)
          .order('stats_priority', { ascending: true }),
        supabase
          .from('external_collection_settings')
          .select('contract_address, stats_priority')
          .not('stats_priority', 'is', null)
          .order('stats_priority', { ascending: true }),
      ]);

      const lumio = (lumioResult.data || []).map(d => ({
        contract_address: d.contract_address,
        priority: d.stats_priority!,
      }));
      const external = (externalResult.data || []).map(d => ({
        contract_address: d.contract_address,
        priority: d.stats_priority!,
      }));

      return [...lumio, ...external].sort((a, b) => a.priority - b.priority);
    },
    staleTime: 10 * 60 * 1000, // 10 minutes - priorities rarely change
    refetchOnWindowFocus: false,
  });
}

/**
 * Get New Collections for homepage carousel
 * Combines priority data with full collection stats
 * @param allCollections - Optional pre-fetched collections (for deduplication)
 * @param statsLoading - Optional loading state from parent
 */
export function useNewCollections(allCollections?: any[], statsLoading?: boolean) {
  // Only fetch if not passed from parent (for backward compatibility)
  const { data: fetchedCollections, isLoading: fetchLoading } = useAllCollectionStatsDB();
  const collections = allCollections ?? fetchedCollections;
  const isStatsLoading = statsLoading ?? fetchLoading;
  
  const { data: priorities, isLoading: prioritiesLoading } = useNewCollectionsPriority();

  const newCollections = useMemo(() => {
    if (!collections || !priorities?.length) return [];

    // Create a map of contract_address -> priority
    const priorityMap = new Map(
      priorities.map(p => [p.contract_address.toLowerCase(), p.priority])
    );

    // Filter collections that have a new_priority set
    const prioritized = collections
      .filter(c => priorityMap.has(c.collection_address.toLowerCase()))
      .filter(c => c.collection_image && c.collection_image.trim() !== '')
      .sort((a, b) => {
        const aPriority = priorityMap.get(a.collection_address.toLowerCase()) || 999;
        const bPriority = priorityMap.get(b.collection_address.toLowerCase()) || 999;
        return aPriority - bPriority;
      })
      .slice(0, 12);

    return prioritized;
  }, [collections, priorities]);

  return {
    newCollections,
    isLoading: isStatsLoading || prioritiesLoading,
  };
}

/**
 * Get Hot Collections for homepage carousel
 * Combines priority data with full collection stats
 * @param allCollections - Optional pre-fetched collections (for deduplication)
 * @param statsLoading - Optional loading state from parent
 */
export function useHotCollections(allCollections?: any[], statsLoading?: boolean) {
  // Only fetch if not passed from parent (for backward compatibility)
  const { data: fetchedCollections, isLoading: fetchLoading } = useAllCollectionStatsDB();
  const collections = allCollections ?? fetchedCollections;
  const isStatsLoading = statsLoading ?? fetchLoading;
  
  const { data: priorities, isLoading: prioritiesLoading } = useHotCollectionsPriority();

  const hotCollections = useMemo(() => {
    if (!collections || !priorities?.length) return [];

    const priorityMap = new Map(
      priorities.map(p => [p.contract_address.toLowerCase(), p.priority])
    );

    const prioritized = collections
      .filter(c => priorityMap.has(c.collection_address.toLowerCase()))
      .filter(c => c.collection_image && c.collection_image.trim() !== '')
      .sort((a, b) => {
        const aPriority = priorityMap.get(a.collection_address.toLowerCase()) || 999;
        const bPriority = priorityMap.get(b.collection_address.toLowerCase()) || 999;
        return aPriority - bPriority;
      })
      .slice(0, 12);

    return prioritized;
  }, [collections, priorities]);

  return {
    hotCollections,
    isLoading: isStatsLoading || prioritiesLoading,
  };
}

/**
 * Get Hero Carousel Collections for homepage hero section
 * Combines priority data with full collection stats and includes custom banners
 * @param allCollections - Optional pre-fetched collections (for deduplication)
 * @param statsLoading - Optional loading state from parent
 */
export function useHeroCollections(allCollections?: any[], statsLoading?: boolean) {
  // Only fetch if not passed from parent (for backward compatibility)
  const { data: fetchedCollections, isLoading: fetchLoading } = useAllCollectionStatsDB();
  const collections = allCollections ?? fetchedCollections;
  const isStatsLoading = statsLoading ?? fetchLoading;
  
  const { data: priorities, isLoading: prioritiesLoading } = useHeroCarouselPriority();

  const heroCollections = useMemo(() => {
    if (!collections || !priorities?.length) return [];

    // Create a map of contract_address -> { priority, banner_image }
    const priorityMap = new Map(
      priorities.map(p => [p.contract_address.toLowerCase(), { 
        priority: p.priority, 
        banner_image: p.banner_image 
      }])
    );

    // Filter collections that have a hero_priority set
    const prioritized = collections
      .filter(c => priorityMap.has(c.collection_address.toLowerCase()))
      .filter(c => c.collection_image && c.collection_image.trim() !== '')
      .map(c => {
        const priorityData = priorityMap.get(c.collection_address.toLowerCase());
        return {
          ...c,
          // Priority: 1) Hero-specific banner, 2) Collection banner, 3) Collection image
          banner_image: priorityData?.banner_image || c.banner_image || c.collection_image,
        };
      })
      .sort((a, b) => {
        const aPriority = priorityMap.get(a.collection_address.toLowerCase())?.priority || 999;
        const bPriority = priorityMap.get(b.collection_address.toLowerCase())?.priority || 999;
        return aPriority - bPriority;
      })
      .slice(0, 10);

    return prioritized;
  }, [collections, priorities]);

  return {
    heroCollections,
    isLoading: isStatsLoading || prioritiesLoading,
  };
}

/**
 * Fetch all active hero_slides (events + adverts + collection refs) from the
 * unified hero_slides table. For collection-typed slides, enriches with
 * collection stats. Returns a list ready to pass to <HeroCarousel slides={...} />
 */
export function useHeroSlides(allCollections?: any[], statsLoading?: boolean) {
  const { data: fetchedCollections, isLoading: fetchLoading } = useAllCollectionStatsDB();
  const collections = allCollections ?? fetchedCollections;
  const isStatsLoading = statsLoading ?? fetchLoading;

  const { data: slides, isLoading: slidesLoading } = useQuery({
    queryKey: ['homepage-hero-slides'],
    queryFn: async () => {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('hero_slides')
        .select('*')
        .eq('is_active', true)
        .or(`start_date.is.null,start_date.lte.${nowIso}`)
        .or(`end_date.is.null,end_date.gte.${nowIso}`)
        .order('priority', { ascending: true });
      if (error) {
        console.warn('Error fetching hero_slides:', error.message);
        return [];
      }
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const merged = useMemo(() => {
    if (!slides?.length) return [];
    const colMap = new Map(
      (collections || []).map((c: any) => [c.collection_address.toLowerCase(), c])
    );
    return slides.map((s: any) => {
      const base = {
        id: s.id,
        slide_type: s.slide_type,
        priority: s.priority,
        title: s.title,
        subtitle: s.subtitle,
        description: s.description,
        image_url: s.image_url,
        banner_url: s.banner_url,
        link_url: s.link_url,
        link_text: s.link_text,
        stat1_label: s.stat1_label,
        stat1_value: s.stat1_value,
        stat2_label: s.stat2_label,
        stat2_value: s.stat2_value,
      };
      if (s.slide_type === 'collection' && s.collection_address) {
        const c = colMap.get(s.collection_address.toLowerCase());
        if (c) {
          return {
            ...base,
            collection_address: s.collection_address,
            collection_name: c.collection_name,
            collection_image: c.collection_image,
            banner_url: s.banner_url || c.banner_image || c.collection_image || '',
            is_verified: c.is_verified,
            floor_price: c.floor_price,
            total_volume: c.total_volume,
            chain_id: c.chain_id,
            link_url: s.link_url || `/collection/${s.collection_address}`,
          };
        }
      }
      return base;
    }).filter((s: any) => !!s.banner_url);
  }, [slides, collections]);

  return {
    heroSlides: merged,
    isLoading: slidesLoading || (merged.some(s => s.slide_type === 'collection') && isStatsLoading),
  };
}

/**
 * Get Stats Collections for homepage stats table
 * Combines priority data with full collection stats
 * @param allCollections - Optional pre-fetched collections (for deduplication)
 * @param statsLoading - Optional loading state from parent
 */
export function useStatsCollections(allCollections?: any[], statsLoading?: boolean) {
  // Only fetch if not passed from parent (for backward compatibility)
  const { data: fetchedCollections, isLoading: fetchLoading, error } = useAllCollectionStatsDB();
  const collections = allCollections ?? fetchedCollections;
  const isStatsLoading = statsLoading ?? fetchLoading;
  
  const { data: priorities, isLoading: prioritiesLoading } = useStatsCollectionsPriority();

  const statsCollections = useMemo(() => {
    if (!collections) return [];

    // If no priorities are set, fall back to showing all collections with images
    if (!priorities?.length) {
      return collections
        .filter(c => c.collection_image && c.collection_image.trim() !== '')
        .slice(0, 20);
    }

    const priorityMap = new Map(
      priorities.map(p => [p.contract_address.toLowerCase(), p.priority])
    );

    const prioritized = collections
      .filter(c => priorityMap.has(c.collection_address.toLowerCase()))
      .filter(c => c.collection_image && c.collection_image.trim() !== '')
      .sort((a, b) => {
        const aPriority = priorityMap.get(a.collection_address.toLowerCase()) || 999;
        const bPriority = priorityMap.get(b.collection_address.toLowerCase()) || 999;
        return aPriority - bPriority;
      })
      .slice(0, 20);

    return prioritized;
  }, [collections, priorities]);

  return {
    statsCollections,
    isLoading: isStatsLoading || prioritiesLoading,
    error,
  };
}

/**
 * ⚡ OPTIMIZED: Combined hook for homepage - fetches useAllCollectionStatsDB ONCE
 * and passes data to child hooks to prevent duplicate heavy queries
 * 
 * CRITICAL: Uses database-only hook to avoid RPC spam (no blockchain calls!)
 */
export function useHomepageCollections() {
  // Single source of truth - only fetch once from DATABASE (no RPC calls)
  const { data: allCollections, isLoading: statsLoading, error } = useAllCollectionStatsDB();
  
  // Pass pre-fetched data to child hooks (prevents duplicate calls)
  const { heroCollections, isLoading: heroLoading } = useHeroCollections(allCollections, statsLoading);
  const { heroSlides, isLoading: heroSlidesLoading } = useHeroSlides(allCollections, statsLoading);
  const { newCollections, isLoading: newLoading } = useNewCollections(allCollections, statsLoading);
  const { hotCollections, isLoading: hotLoading } = useHotCollections(allCollections, statsLoading);
  const { statsCollections, isLoading: statsTableLoading } = useStatsCollections(allCollections, statsLoading);

  return {
    heroCollections,
    heroSlides,
    newCollections,
    hotCollections,
    statsCollections,
    allCollections,
    isLoading: statsLoading || heroLoading || heroSlidesLoading || newLoading || hotLoading || statsTableLoading,
    error,
  };
}

// ============================================================================
// LEGACY HOOKS - Keep for backward compatibility but will be deprecated
// ============================================================================

interface HomepagePrioritySetting {
  contract_address: string;
  homepage_priority: number;
  is_featured: boolean;
}

/**
 * @deprecated Use section-specific hooks instead (useNewCollections, useHotCollections, useStatsCollections)
 */
export function useHomepagePrioritySettings() {
  const { data: lumioPriorities } = useQuery({
    queryKey: ['homepage-lumio-priorities'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_contracts')
        .select('contract_address, homepage_priority, is_featured')
        .gt('homepage_priority', 0);

      if (error) {
        console.warn('Error fetching Lumio homepage priorities:', error.message);
        return [];
      }

      return (data || []) as HomepagePrioritySetting[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: externalPriorities } = useQuery({
    queryKey: ['homepage-external-priorities'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('external_collection_settings')
        .select('contract_address, homepage_priority, is_featured');

      if (error) {
        console.warn('Error fetching external homepage priorities:', error.message);
        return [];
      }

      return (data || []) as HomepagePrioritySetting[];
    },
    staleTime: 5 * 60 * 1000,
  });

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
 * @deprecated Use section-specific hooks instead
 */
export function useAllCollectionStatsWithPriority() {
  const { data: collections, isLoading, error } = useAllCollectionStatsDB();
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

  const sortedByPriority = useMemo(() => {
    return [...collectionsWithPriority].sort((a, b) => {
      if (b.homepage_priority !== a.homepage_priority) {
        return b.homepage_priority - a.homepage_priority;
      }
      if (b.is_homepage_featured !== a.is_homepage_featured) {
        return b.is_homepage_featured ? 1 : -1;
      }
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
