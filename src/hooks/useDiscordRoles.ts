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

/**
 * Fetch Discord roles for the LUMIO server
 */
async function fetchDiscordRoles(): Promise<DiscordRole[]> {
  const response = await fetch(`${DISCORD_API_BASE}/api/discord/roles/${LUMIO_GUILD_ID}`);
  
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
 * Convert Discord color integer to hex string
 */
export function discordColorToHex(color: number): string {
  if (!color || color === 0) return '#99AAB5'; // Default Discord grey
  return `#${color.toString(16).padStart(6, '0')}`;
}
