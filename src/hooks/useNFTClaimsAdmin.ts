import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const NFT_CLAIMS_API_BASE = 'https://lumio-bot-production.up.railway.app';
const LUMIO_GUILD_ID = '1419996272906993787';

// Types for Admin API - matches API response (camelCase)
export interface NFTClaimSystemAdmin {
  id: number;
  collection: string;
  points: number;
  interval: 'hourly' | 'daily' | 'weekly' | 'custom';
  intervalValue: number;
  cooldownType: 'per_user_per_system';
  createdAt: string;
  // Optional fields that may or may not be in response
  enabled?: boolean;
  collection_name?: string;
}

export interface CreateNFTClaimSystemParams {
  collection: string;
  collection_name?: string;
  points: number;
  interval: 'hourly' | 'daily' | 'weekly' | 'custom';
  interval_value?: number;
}

export interface UpdateNFTClaimSystemParams {
  collection_name?: string;
  points?: number;
  interval?: 'hourly' | 'daily' | 'weekly' | 'custom';
  interval_value?: number;
  enabled?: boolean;
}

interface AdminApiResponse<T> {
  success: boolean;
  message?: string;
  system?: T;
  error?: string;
}

interface SystemsListResponse {
  success: boolean;
  systems: NFTClaimSystemAdmin[];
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

  const response = await fetch(`${NFT_CLAIMS_API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || data.error || 'Admin API request failed');
  }

  return data;
}

// Fetch all NFT claim systems - uses public endpoint (no /all admin endpoint)
async function fetchAllSystems(walletAddress: string): Promise<NFTClaimSystemAdmin[]> {
  // The API returns all systems from the public endpoint
  const response = await fetch(
    `${NFT_CLAIMS_API_BASE}/api/nft-claims/systems/${LUMIO_GUILD_ID}`
  );
  
  if (!response.ok) {
    throw new Error('Failed to fetch NFT claim systems');
  }
  
  const data = await response.json();
  return data.systems || [];
}

// Create a new NFT claim system
async function createSystem(
  walletAddress: string,
  params: CreateNFTClaimSystemParams
): Promise<NFTClaimSystemAdmin> {
  const data = await adminFetch<AdminApiResponse<NFTClaimSystemAdmin>>(
    '/api/nft-claims/systems',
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

// Update an existing NFT claim system
async function updateSystem(
  walletAddress: string,
  systemId: number,
  params: UpdateNFTClaimSystemParams
): Promise<NFTClaimSystemAdmin> {
  const data = await adminFetch<AdminApiResponse<NFTClaimSystemAdmin>>(
    `/api/nft-claims/systems/${systemId}`,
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

// Disable an NFT claim system
async function disableSystem(
  walletAddress: string,
  systemId: number
): Promise<void> {
  const data = await adminFetch<AdminApiResponse<never>>(
    `/api/nft-claims/systems/${systemId}`,
    walletAddress,
    {
      method: 'DELETE',
    }
  );

  if (!data.success) {
    throw new Error(data.message || 'Failed to disable system');
  }
}

// Hook to fetch all NFT claim systems (admin)
export function useNFTClaimSystemsAdmin(walletAddress: string | null) {
  return useQuery({
    queryKey: ['nft-claim-systems-admin', walletAddress],
    queryFn: () => fetchAllSystems(walletAddress!),
    enabled: !!walletAddress,
    staleTime: 30 * 1000, // 30 seconds
    retry: false, // Don't retry on permission errors
  });
}

// Hook to create a new NFT claim system
export function useCreateNFTClaimSystem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      walletAddress,
      params,
    }: {
      walletAddress: string;
      params: CreateNFTClaimSystemParams;
    }) => createSystem(walletAddress, params),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['nft-claim-systems-admin', variables.walletAddress],
      });
      queryClient.invalidateQueries({ queryKey: ['nft-claim-systems'] });
    },
  });
}

// Hook to update an NFT claim system
export function useUpdateNFTClaimSystem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      walletAddress,
      systemId,
      params,
    }: {
      walletAddress: string;
      systemId: number;
      params: UpdateNFTClaimSystemParams;
    }) => updateSystem(walletAddress, systemId, params),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['nft-claim-systems-admin', variables.walletAddress],
      });
      queryClient.invalidateQueries({ queryKey: ['nft-claim-systems'] });
    },
  });
}

// Hook to disable an NFT claim system
export function useDisableNFTClaimSystem() {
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
        queryKey: ['nft-claim-systems-admin', variables.walletAddress],
      });
      queryClient.invalidateQueries({ queryKey: ['nft-claim-systems'] });
    },
  });
}

// Combined hook for admin NFT claims management
export function useNFTClaimsAdmin(walletAddress: string | null) {
  const systemsQuery = useNFTClaimSystemsAdmin(walletAddress);
  const createMutation = useCreateNFTClaimSystem();
  const updateMutation = useUpdateNFTClaimSystem();
  const disableMutation = useDisableNFTClaimSystem();

  const createSystem = useCallback(
    async (params: CreateNFTClaimSystemParams) => {
      if (!walletAddress) throw new Error('Wallet not connected');
      return createMutation.mutateAsync({ walletAddress, params });
    },
    [walletAddress, createMutation]
  );

  const updateSystem = useCallback(
    async (systemId: number, params: UpdateNFTClaimSystemParams) => {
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
