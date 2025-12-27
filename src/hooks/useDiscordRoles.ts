import { useQuery } from '@tanstack/react-query';

const DISCORD_API_BASE = 'https://lumio-bot-production.up.railway.app';

export interface DiscordRole {
  id: string;
  name: string;
  color: string;
  position: number;
  hoist: boolean;
  managed: boolean;
  mentionable?: boolean;
  memberCount?: number;
}

export interface UserRolesResponse {
  roles: DiscordRole[];
  totalRoles: number;
  linked: boolean;
  inServer: boolean;
  discordId: string;
  discordUsername: string;
  discordAvatar?: string;
}

export interface RoleCheckResponse {
  hasRole: boolean;
  roleId?: string;
  roleName?: string;
  roleColor?: string;
  discordId?: string;
  discordUsername?: string;
  reason?: string;
  message?: string;
}

export interface ServerRolesResponse {
  guildId: string;
  guildName: string;
  roles: DiscordRole[];
  totalRoles: number;
  metadata: {
    timestamp: string;
    includeManaged: boolean;
    includeEveryone: boolean;
  };
}

/**
 * Fetch all Discord roles for the LUMIO server (for admin dropdowns)
 */
async function fetchServerRoles(): Promise<DiscordRole[]> {
  const response = await fetch(`${DISCORD_API_BASE}/api/roles/server`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch server roles');
  }
  
  const data: ServerRolesResponse = await response.json();
  return data.roles || [];
}

/**
 * Fetch all roles for a user by their wallet address
 */
async function fetchUserRolesByWallet(walletAddress: string): Promise<UserRolesResponse> {
  const response = await fetch(`${DISCORD_API_BASE}/api/roles/user-roles?wallet=${walletAddress}`);
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || 'Failed to fetch user roles');
  }
  
  return response.json();
}

/**
 * Check if a wallet owner has a specific Discord role
 */
export async function checkWalletHasRole(walletAddress: string, roleId: string): Promise<RoleCheckResponse> {
  try {
    const response = await fetch(`${DISCORD_API_BASE}/api/roles/check?wallet=${walletAddress}&role_id=${roleId}`);
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return { 
        hasRole: false, 
        reason: 'api_error',
        message: error.message || 'Failed to check role'
      };
    }
    
    return response.json();
  } catch (error) {
    return { 
      hasRole: false, 
      reason: 'network_error',
      message: error instanceof Error ? error.message : 'Network error' 
    };
  }
}

/**
 * Hook to fetch available Discord roles from the LUMIO server (for admin dropdowns)
 */
export function useDiscordRoles() {
  return useQuery({
    queryKey: ['discord-server-roles'],
    queryFn: fetchServerRoles,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook to fetch a user's Discord roles by wallet address
 */
export function useUserDiscordRoles(walletAddress: string | null) {
  return useQuery({
    queryKey: ['discord-user-roles', walletAddress],
    queryFn: () => fetchUserRolesByWallet(walletAddress!),
    enabled: !!walletAddress,
    staleTime: 30 * 1000, // 30 seconds - roles can change
    refetchOnWindowFocus: true,
  });
}

/**
 * Hook to check if a user has a specific Discord role by wallet
 */
export function useWalletHasDiscordRole(walletAddress: string | null, roleId: string | null) {
  return useQuery({
    queryKey: ['discord-role-check', walletAddress, roleId],
    queryFn: () => checkWalletHasRole(walletAddress!, roleId!),
    enabled: !!walletAddress && !!roleId,
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: true,
  });
}

/**
 * Convert Discord color hex to proper format (already in hex from new API)
 */
export function discordColorToHex(color: string | number): string {
  if (typeof color === 'string') {
    return color.startsWith('#') ? color : `#${color}`;
  }
  if (!color || color === 0) return '#99AAB5'; // Default Discord grey
  return `#${color.toString(16).padStart(6, '0')}`;
}
