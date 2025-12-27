import { useQuery } from '@tanstack/react-query';

const DISCORD_API_BASE = 'https://lumio-bot-production.up.railway.app';
const LUMIO_GUILD_ID = '1419996272906993787';

export interface DiscordRole {
  id: string;
  name: string;
  color: number;
  position: number;
  permissions: string;
  managed: boolean;
  mentionable: boolean;
}

export interface UserDiscordSummary {
  userId: string;
  username: string;
  avatar: string | null;
  profile: {
    xp: number;
    level: number;
    rank: number | null;
  };
  roles: string[]; // Array of role IDs the user has
}

/**
 * Fetch Discord roles for the LUMIO server
 */
async function fetchDiscordRoles(): Promise<DiscordRole[]> {
  const response = await fetch(`${DISCORD_API_BASE}/api/guilds/${LUMIO_GUILD_ID}/roles`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch Discord roles');
  }
  
  const data = await response.json();
  
  // Filter out @everyone and bot-managed roles, sort by position descending
  return (data.roles || data || [])
    .filter((role: DiscordRole) => role.name !== '@everyone' && !role.managed)
    .sort((a: DiscordRole, b: DiscordRole) => b.position - a.position);
}

/**
 * Fetch user's Discord summary including their roles
 */
async function fetchUserDiscordSummary(discordId: string): Promise<UserDiscordSummary> {
  const response = await fetch(`${DISCORD_API_BASE}/api/users/${discordId}/summary?guild_id=${LUMIO_GUILD_ID}`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch user Discord summary');
  }
  
  return response.json();
}

/**
 * Check if user has a specific Discord role by ID or name
 */
export async function checkUserHasRole(discordId: string, roleIdOrName: string): Promise<{
  hasRole: boolean;
  userRoles: string[];
  error?: string;
}> {
  try {
    // Fetch user summary to get their roles
    const userSummary = await fetchUserDiscordSummary(discordId);
    
    // If we get role IDs back, check directly
    if (userSummary.roles && userSummary.roles.length > 0) {
      const hasRole = userSummary.roles.includes(roleIdOrName);
      return { hasRole, userRoles: userSummary.roles };
    }
    
    // If roles array is empty, user might not be in the server or has no roles
    // Also try to match by role name by fetching all roles
    const allRoles = await fetchDiscordRoles();
    const targetRole = allRoles.find(r => r.id === roleIdOrName || r.name.toLowerCase() === roleIdOrName.toLowerCase());
    
    if (!targetRole) {
      return { hasRole: false, userRoles: [], error: 'Role not found in server' };
    }
    
    // Check if user has this specific role
    const hasRole = userSummary.roles?.includes(targetRole.id) || false;
    return { hasRole, userRoles: userSummary.roles || [] };
  } catch (error) {
    return { 
      hasRole: false, 
      userRoles: [], 
      error: error instanceof Error ? error.message : 'Failed to check role' 
    };
  }
}

/**
 * Hook to fetch available Discord roles from the LUMIO server
 */
export function useDiscordRoles() {
  return useQuery({
    queryKey: ['discord-roles', LUMIO_GUILD_ID],
    queryFn: fetchDiscordRoles,
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });
}

/**
 * Hook to fetch a user's Discord summary including roles
 */
export function useUserDiscordSummary(discordId: string | null) {
  return useQuery({
    queryKey: ['discord-user-summary', discordId],
    queryFn: () => fetchUserDiscordSummary(discordId!),
    enabled: !!discordId,
    staleTime: 30 * 1000, // 30 seconds - roles can change
    refetchOnWindowFocus: true,
  });
}

/**
 * Hook to check if a user has a specific Discord role
 */
export function useUserHasDiscordRole(discordId: string | null, roleId: string | null) {
  const { data: userSummary, isLoading, error } = useUserDiscordSummary(discordId);
  const { data: allRoles } = useDiscordRoles();
  
  const hasRole = (() => {
    if (!roleId || !userSummary) return false;
    
    // Check by role ID
    if (userSummary.roles?.includes(roleId)) return true;
    
    // Try to find the role and check by name
    const targetRole = allRoles?.find(r => r.id === roleId || r.name.toLowerCase() === roleId.toLowerCase());
    if (targetRole && userSummary.roles?.includes(targetRole.id)) return true;
    
    return false;
  })();
  
  return {
    hasRole,
    isLoading,
    error,
    userRoles: userSummary?.roles || [],
  };
}

/**
 * Convert Discord color integer to hex string
 */
export function discordColorToHex(color: number): string {
  if (!color || color === 0) return '#99AAB5'; // Default Discord grey
  return `#${color.toString(16).padStart(6, '0')}`;
}
