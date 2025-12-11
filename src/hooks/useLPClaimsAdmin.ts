import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const LP_CLAIMS_API_BASE = 'https://lumio-bot-production.up.railway.app';
const LUMIO_GUILD_ID = '1419996272906993787';

// Types for Admin API
export interface LPClaimSystemAdmin {
  id: number;
  guild_id: string;
  channel_id: string;
  log_channel_id: string;
  points_amount: number;
  interval_type: 'hours' | 'days';
  interval_value: number;
  cooldown_type: 'per-user' | 'global';
  button_text: string;
  enabled: boolean;
  created_at: string;
  message_id?: string | null;
}

export interface CreateSystemParams {
  channel_id: string;
  log_channel_id: string;
  button_text: string;
  points_amount: number;
  interval_type: 'hours' | 'days';
  interval_value: number;
  cooldown_type: 'per-user' | 'global';
}

export interface UpdateSystemParams {
  channel_id?: string;
  log_channel_id?: string;
  button_text?: string;
  points_amount?: number;
  interval_type?: 'hours' | 'days';
  interval_value?: number;
  cooldown_type?: 'per-user' | 'global';
  enabled?: boolean;
}

interface AdminApiResponse<T> {
  success: boolean;
  message?: string;
  system?: T;
  error?: string;
}

interface SystemsListResponse {
  guild_id: string;
  total_systems: number;
  systems: LPClaimSystemAdmin[];
}

// Helper to make authenticated admin requests
async function adminFetch<T>(
  endpoint: string,
  walletAddress: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: HeadersInit = {
    'X-Wallet-Address': walletAddress,
    'X-Guild-Id': LUMIO_GUILD_ID,
    ...options.headers,
  };

  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${LP_CLAIMS_API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || data.error || 'Admin API request failed');
  }

  return data;
}

// Fetch all systems (including disabled) - Admin only
async function fetchAllSystems(walletAddress: string): Promise<LPClaimSystemAdmin[]> {
  const data = await adminFetch<SystemsListResponse>(
    `/api/lp-claims/systems/${LUMIO_GUILD_ID}/all`,
    walletAddress
  );
  return data.systems;
}

// Create a new claim system
async function createSystem(
  walletAddress: string,
  params: CreateSystemParams
): Promise<LPClaimSystemAdmin> {
  const data = await adminFetch<AdminApiResponse<LPClaimSystemAdmin>>(
    '/api/lp-claims/systems',
    walletAddress,
    {
      method: 'POST',
      body: JSON.stringify({
        guild_id: LUMIO_GUILD_ID,
        ...params,
      }),
    }
  );

  if (!data.success || !data.system) {
    throw new Error(data.message || 'Failed to create system');
  }

  return data.system;
}

// Update an existing claim system
async function updateSystem(
  walletAddress: string,
  systemId: number,
  params: UpdateSystemParams
): Promise<LPClaimSystemAdmin> {
  const data = await adminFetch<AdminApiResponse<LPClaimSystemAdmin>>(
    `/api/lp-claims/systems/${systemId}`,
    walletAddress,
    {
      method: 'PUT',
      body: JSON.stringify(params),
    }
  );

  if (!data.success || !data.system) {
    throw new Error(data.message || 'Failed to update system');
  }

  return data.system;
}

// Disable a claim system
async function disableSystem(
  walletAddress: string,
  systemId: number
): Promise<void> {
  const data = await adminFetch<AdminApiResponse<never>>(
    `/api/lp-claims/systems/${systemId}`,
    walletAddress,
    {
      method: 'DELETE',
    }
  );

  if (!data.success) {
    throw new Error(data.message || 'Failed to disable system');
  }
}

// Hook to fetch all LP claim systems (admin)
export function useLPClaimSystemsAdmin(walletAddress: string | null) {
  return useQuery({
    queryKey: ['lp-claim-systems-admin', walletAddress],
    queryFn: () => fetchAllSystems(walletAddress!),
    enabled: !!walletAddress,
    staleTime: 30 * 1000, // 30 seconds
    retry: false, // Don't retry on permission errors
  });
}

// Hook to create a new LP claim system
export function useCreateLPClaimSystem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      walletAddress,
      params,
    }: {
      walletAddress: string;
      params: CreateSystemParams;
    }) => createSystem(walletAddress, params),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['lp-claim-systems-admin', variables.walletAddress],
      });
      queryClient.invalidateQueries({ queryKey: ['lp-claim-systems'] });
    },
  });
}

// Hook to update an LP claim system
export function useUpdateLPClaimSystem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      walletAddress,
      systemId,
      params,
    }: {
      walletAddress: string;
      systemId: number;
      params: UpdateSystemParams;
    }) => updateSystem(walletAddress, systemId, params),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['lp-claim-systems-admin', variables.walletAddress],
      });
      queryClient.invalidateQueries({ queryKey: ['lp-claim-systems'] });
    },
  });
}

// Hook to disable an LP claim system
export function useDisableLPClaimSystem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      walletAddress,
      systemId,
    }: {
      walletAddress: string;
      systemId: number;
    }) => disableSystem(walletAddress, systemId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['lp-claim-systems-admin', variables.walletAddress],
      });
      queryClient.invalidateQueries({ queryKey: ['lp-claim-systems'] });
    },
  });
}

// Combined hook for admin LP claims management
export function useLPClaimsAdmin(walletAddress: string | null) {
  const systemsQuery = useLPClaimSystemsAdmin(walletAddress);
  const createMutation = useCreateLPClaimSystem();
  const updateMutation = useUpdateLPClaimSystem();
  const disableMutation = useDisableLPClaimSystem();

  const createSystem = useCallback(
    async (params: CreateSystemParams) => {
      if (!walletAddress) throw new Error('Wallet not connected');
      return createMutation.mutateAsync({ walletAddress, params });
    },
    [walletAddress, createMutation]
  );

  const updateSystem = useCallback(
    async (systemId: number, params: UpdateSystemParams) => {
      if (!walletAddress) throw new Error('Wallet not connected');
      return updateMutation.mutateAsync({ walletAddress, systemId, params });
    },
    [walletAddress, updateMutation]
  );

  const disableSystem = useCallback(
    async (systemId: number) => {
      if (!walletAddress) throw new Error('Wallet not connected');
      return disableMutation.mutateAsync({ walletAddress, systemId });
    },
    [walletAddress, disableMutation]
  );

  const enableSystem = useCallback(
    async (systemId: number) => {
      if (!walletAddress) throw new Error('Wallet not connected');
      return updateMutation.mutateAsync({
        walletAddress,
        systemId,
        params: { enabled: true },
      });
    },
    [walletAddress, updateMutation]
  );

  return {
    systems: systemsQuery.data || [],
    isLoading: systemsQuery.isLoading,
    error: systemsQuery.error,
    refetch: systemsQuery.refetch,
    createSystem,
    updateSystem,
    disableSystem,
    enableSystem,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDisabling: disableMutation.isPending,
  };
}
