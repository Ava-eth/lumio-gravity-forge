import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

// Types
export type LaunchMode = "PRESALE" | "DEGEN" | "ICO" | "IDO" | "TGE" | "FAIR_LAUNCH";
export type LaunchStatus = "pending" | "upcoming" | "live" | "ended" | "cancelled" | "refunding";

/**
 * Normalize project status: pending with future start_time = upcoming, pending with past start_time = live
 */
function normalizeProjectStatus(project: { status: string; start_time: string | null; end_time?: string | null; raised_amount?: number; soft_cap?: number }): string {
  if (project.status === 'pending') {
    const now = Date.now();
    // If end_time has passed, determine if it failed or ended
    if (project.end_time && new Date(project.end_time).getTime() < now) {
      // If raised amount didn't meet soft cap, it failed
      if (project.soft_cap && project.raised_amount != null && project.raised_amount < project.soft_cap) {
        return 'failed';
      }
      return 'ended';
    }
    if (project.start_time && new Date(project.start_time).getTime() > now) {
      return 'upcoming';
    }
    return 'live';
  }
  return project.status;
}

export interface LaunchpadProject {
  id: string;
  chain_project_id?: number; // On-chain project ID from LaunchpadFactory
  escrow_address?: string | null; // On-chain escrow contract address
  token_name: string;
  token_symbol: string;
  token_description: string | null;
  token_logo_url: string | null;
  token_banner_url: string | null;
  token_address: string | null;
  total_supply: number;
  tokens_for_sale: number;
  mode: string; // Database returns string, cast to LaunchMode when needed
  status: string; // Database returns string, cast to LaunchStatus when needed
  soft_cap: number;
  hard_cap: number;
  min_contribution: number;
  max_contribution: number | null;
  token_price: number;
  start_time: string | null;
  end_time: string | null;
  raised_amount: number;
  participants_count: number;
  vesting_enabled: boolean;
  vesting_cliff_days: number | null;
  vesting_duration_days: number | null;
  tge_unlock_percent: number | null;
  whitelist_enabled: boolean;
  listing_price: number | null;
  liquidity_percent: number | null;
  website_url: string | null;
  twitter_url: string | null;
  telegram_url: string | null;
  discord_url: string | null;
  creator_wallet: string;
  creator_name: string | null;
  creator_avatar_url: string | null;
  reputation_score: number;
  is_verified: boolean;
  is_featured: boolean;
  is_hidden?: boolean | null;
  factory_address: string | null;
  created_at: string;
  updated_at: string;
  // Computed fields
  progress_percent?: number;
}

export interface LaunchpadContribution {
  id: string;
  project_id: string;
  contributor_wallet: string;
  amount: number;
  tokens_allocated: number;
  tokens_claimed: number;
  refunded: boolean;
  tx_hash: string | null;
  created_at: string;
}

interface UseLaunchpadProjectsOptions {
  status?: LaunchStatus | "all";
  mode?: LaunchMode | "all";
  featuredOnly?: boolean;
  limit?: number;
  enabled?: boolean;
}

// Cache key factory
const LAUNCHPAD_KEYS = {
  all: ["launchpad"] as const,
  projects: () => [...LAUNCHPAD_KEYS.all, "projects"] as const,
  projectsList: (filters: UseLaunchpadProjectsOptions) => 
    [...LAUNCHPAD_KEYS.projects(), filters] as const,
  project: (id: string) => [...LAUNCHPAD_KEYS.all, "project", id] as const,
  featured: () => [...LAUNCHPAD_KEYS.all, "featured"] as const,
  spotlight: () => [...LAUNCHPAD_KEYS.all, "spotlight"] as const,
  contributions: (wallet: string) => [...LAUNCHPAD_KEYS.all, "contributions", wallet] as const,
  stats: () => [...LAUNCHPAD_KEYS.all, "stats"] as const,
};

/**
 * Main hook for fetching launchpad projects with caching and real-time updates
 */
export function useLaunchpadProjects(options: UseLaunchpadProjectsOptions = {}) {
  const { 
    status = "all", 
    mode = "all", 
    featuredOnly = false,
    limit = 50,
    enabled = true 
  } = options;
  
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: LAUNCHPAD_KEYS.projectsList({ status, mode, featuredOnly, limit }),
    queryFn: async (): Promise<LaunchpadProject[]> => {
      let query = supabase
        .from("launchpad_projects")
        .select("*")
        .order("is_featured", { ascending: false })
        .order("start_time", { ascending: true })
        .limit(limit);

      if (status !== "all") {
        query = query.eq("status", status);
      }
      
      if (mode !== "all") {
        query = query.eq("mode", mode);
      }
      
      if (featuredOnly) {
        query = query.eq("is_featured", true);
      }

      const { data, error } = await query;

      if (error) {
        console.error("Error fetching launchpad projects:", error);
        throw error;
      }

      // Filter out hidden projects and add computed fields
      return (data || [])
        .filter(project => !project.is_hidden)
        .map(project => ({
          ...project,
          status: normalizeProjectStatus(project),
          progress_percent: project.hard_cap > 0 
            ? Math.min((project.raised_amount / project.hard_cap) * 100, 100)
            : 0
        })) as LaunchpadProject[];
    },
    enabled,
    staleTime: 30000, // Cache for 30 seconds
    refetchInterval: 60000, // Auto-refetch every minute for live updates
  });

  // Real-time subscription for live updates
  useEffect(() => {
    if (!enabled) return;

    const channel = supabase
      .channel("launchpad-projects-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "launchpad_projects",
        },
        (payload) => {
          // Invalidate queries on any change
          queryClient.invalidateQueries({ queryKey: LAUNCHPAD_KEYS.projects() });
          queryClient.invalidateQueries({ queryKey: LAUNCHPAD_KEYS.stats() });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, queryClient]);

  return query;
}

/**
 * Hook to get the current spotlight/featured live project
 */
export function useLaunchpadSpotlight() {
  return useQuery({
    queryKey: LAUNCHPAD_KEYS.spotlight(),
    queryFn: async (): Promise<LaunchpadProject | null> => {
      // First try to find a featured live project
      let { data, error } = await supabase
        .from("launchpad_projects")
        .select("*")
        .eq("status", "live")
        .eq("is_featured", true)
        .limit(1)
        .single();

      if (error || !data) {
        // Fallback to any live project
        const fallback = await supabase
          .from("launchpad_projects")
          .select("*")
          .eq("status", "live")
          .order("raised_amount", { ascending: false })
          .limit(1)
          .single();
        
        data = fallback.data;
        error = fallback.error;
      }

      if (error && error.code !== "PGRST116") { // PGRST116 = no rows
        console.error("Error fetching spotlight:", error);
        return null;
      }

      if (!data || data.is_hidden) return null;

      return {
        ...data,
        progress_percent: data.hard_cap > 0 
          ? Math.min((data.raised_amount / data.hard_cap) * 100, 100)
          : 0
      } as LaunchpadProject;
    },
    staleTime: 15000, // Refresh more frequently for spotlight
    refetchInterval: 30000,
  });
}

/**
 * Hook to get a single launchpad project by ID
 */
export function useLaunchpadProject(id: string | undefined) {
  return useQuery({
    queryKey: LAUNCHPAD_KEYS.project(id || ""),
    queryFn: async (): Promise<LaunchpadProject | null> => {
      if (!id) return null;

      const { data, error } = await supabase
        .from("launchpad_projects")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        console.error("Error fetching project:", error);
        throw error;
      }

      if (!data) return null;

      return {
        ...data,
        status: normalizeProjectStatus(data),
        progress_percent: data.hard_cap > 0 
          ? Math.min((data.raised_amount / data.hard_cap) * 100, 100)
          : 0
      } as LaunchpadProject;
    },
    enabled: !!id,
    staleTime: 15000,
  });
}

/**
 * Hook to get launchpad statistics
 */
export function useLaunchpadStats() {
  return useQuery({
    queryKey: LAUNCHPAD_KEYS.stats(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("launchpad_projects")
        .select("status, raised_amount, participants_count, start_time, is_hidden");

      if (error) {
        console.error("Error fetching stats:", error);
        throw error;
      }

      const projects = (data || []).filter(p => !(p as any).is_hidden);
      
      // Normalize statuses for counting
      const normalized = projects.map(p => normalizeProjectStatus(p));

      return {
        totalProjects: projects.length,
        liveProjects: normalized.filter(s => s === "live").length,
        upcomingProjects: normalized.filter(s => s === "upcoming").length,
        endedProjects: normalized.filter(s => s === "ended").length,
        totalRaised: projects.reduce((sum, p) => sum + Number(p.raised_amount || 0), 0),
        totalParticipants: projects.reduce((sum, p) => sum + Number(p.participants_count || 0), 0),
      };
    },
    staleTime: 60000, // Cache stats for 1 minute
  });
}

/**
 * Hook to get user's contributions across all projects
 */
export function useUserLaunchpadContributions(wallet: string | undefined) {
  return useQuery({
    queryKey: LAUNCHPAD_KEYS.contributions(wallet || ""),
    queryFn: async (): Promise<LaunchpadContribution[]> => {
      if (!wallet) return [];

      const { data, error } = await supabase
        .from("launchpad_contributions")
        .select("*")
        .eq("contributor_wallet", wallet.toLowerCase())
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching contributions:", error);
        throw error;
      }

      return data || [];
    },
    enabled: !!wallet,
    staleTime: 30000,
  });
}

/**
 * Hook to contribute to a project (updates database after blockchain tx)
 */
export function useContributeToProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      projectId,
      wallet,
      amount,
      tokensAllocated,
      txHash,
    }: {
      projectId: string;
      wallet: string;
      amount: number;
      tokensAllocated: number;
      txHash: string;
    }) => {
      // Upsert contribution
      const { data, error } = await supabase
        .from("launchpad_contributions")
        .upsert({
          project_id: projectId,
          contributor_wallet: wallet.toLowerCase(),
          amount,
          tokens_allocated: tokensAllocated,
          tx_hash: txHash,
        }, {
          onConflict: "project_id,contributor_wallet",
        })
        .select()
        .single();

      if (error) throw error;

      // Update project stats (RPC function may not be typed in Supabase client)
      const { error: updateError } = await (supabase.rpc as any)("increment_launchpad_stats", {
        p_project_id: projectId,
        p_amount: amount,
      });

      if (updateError) {
        console.error("Error updating project stats:", updateError);
      }

      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: LAUNCHPAD_KEYS.project(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: LAUNCHPAD_KEYS.projects() });
      queryClient.invalidateQueries({ queryKey: LAUNCHPAD_KEYS.stats() });
      queryClient.invalidateQueries({ queryKey: LAUNCHPAD_KEYS.contributions(variables.wallet) });
      toast.success("Contribution recorded successfully!");
    },
    onError: (error) => {
      console.error("Error recording contribution:", error);
      toast.error("Failed to record contribution");
    },
  });
}

// Helper functions
export const formatTimeRemaining = (endTime: string | null): string => {
  if (!endTime) return "TBA";
  
  const remaining = new Date(endTime).getTime() - Date.now();
  if (remaining <= 0) return "Ended";
  
  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining % 86400000) / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};

export const getTimeUntilStart = (startTime: string | null): string => {
  if (!startTime) return "TBA";
  
  const until = new Date(startTime).getTime() - Date.now();
  if (until <= 0) return "Started";
  
  const days = Math.floor(until / 86400000);
  const hours = Math.floor((until % 86400000) / 3600000);
  
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h`;
};

/**
 * Hook to get projects created by a specific wallet
 */
export function useUserLaunchpadLaunches(wallet: string | undefined) {
  return useQuery({
    queryKey: [...LAUNCHPAD_KEYS.all, "my-launches", wallet || ""],
    queryFn: async (): Promise<LaunchpadProject[]> => {
      if (!wallet) return [];

      const { data, error } = await supabase
        .from("launchpad_projects")
        .select("*")
        .eq("creator_wallet", wallet.toLowerCase())
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching user launches:", error);
        throw error;
      }

      return (data || []).map(project => ({
        ...project,
        status: normalizeProjectStatus(project),
        progress_percent: project.hard_cap > 0 
          ? Math.min((project.raised_amount / project.hard_cap) * 100, 100)
          : 0
      })) as LaunchpadProject[];
    },
    enabled: !!wallet,
    staleTime: 30000,
  });
}

/**
 * Hook to get detailed contribution data with project info
 */
export function useUserContributionsWithProjects(wallet: string | undefined) {
  return useQuery({
    queryKey: [...LAUNCHPAD_KEYS.all, "contributions-detailed", wallet || ""],
    queryFn: async () => {
      if (!wallet) return [];

      // First get contributions
      const { data: contributions, error: contribError } = await supabase
        .from("launchpad_contributions")
        .select("*")
        .eq("contributor_wallet", wallet.toLowerCase())
        .order("created_at", { ascending: false });

      if (contribError) {
        console.error("Error fetching contributions:", contribError);
        throw contribError;
      }

      if (!contributions || contributions.length === 0) return [];

      // Then get associated projects
      const projectIds = [...new Set(contributions.map(c => c.project_id))];
      const { data: projects, error: projectError } = await supabase
        .from("launchpad_projects")
        .select("*")
        .in("id", projectIds);

      if (projectError) {
        console.error("Error fetching projects:", projectError);
      }

      // Merge contribution with project data
      return contributions.map(contribution => ({
        ...contribution,
        project: projects?.find(p => p.id === contribution.project_id) || null,
      }));
    },
    enabled: !!wallet,
    staleTime: 30000,
  });
}
