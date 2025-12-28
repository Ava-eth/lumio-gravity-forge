/**
 * Gravity Explorer API Service
 * Uses the official Blockscout v2 API at https://explorer.gravity.xyz/api/v2
 * Proxied through edge function to avoid CORS issues
 *
 * API Documentation: https://explorer.gravity.xyz/api-docs
 */

// Supabase configuration for edge function proxy
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://fzlvqqxvnrafoktmvpaw.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ6bHZxcXh2bnJhZm9rdG12cGF3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzE4Njk4ODgsImV4cCI6MjA0NzQ0NTg4OH0.BYyyv0H71PHjSQxpLU7j8BEHZlI8FoJP4GmlVkybhk4';

// Helper to call through edge function proxy (avoids CORS)
// Falls back to direct API if proxy fails (may have CORS issues but better than nothing)
async function fetchViaProxy(endpoint: string): Promise<Response> {
  const proxyUrl = `${SUPABASE_URL}/functions/v1/gravity-explorer-proxy?endpoint=${encodeURIComponent(endpoint)}`;
  
  try {
    const response = await fetch(proxyUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
    });
    
    // If proxy works, return response
    if (response.ok || response.status === 404) {
      return response;
    }
    
    // If proxy fails (401, 500, 502, etc), try direct API as fallback
    console.warn('[GravityExplorer] Proxy failed (likely JWT issue or server error), trying direct API...', response.status);
    return fetch(`https://explorer.gravity.xyz/api/v2${endpoint}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });
  } catch (error) {
    // Network error with proxy, try direct API
    console.warn('[GravityExplorer] Proxy error, trying direct API...', error);
    return fetch(`https://explorer.gravity.xyz/api/v2${endpoint}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });
  }
}

// ============ Types ============

export interface GravityNFTInstance {
  id: string;
  animation_url: string;
  external_app_url: string | null;
  image_url: string;
  is_unique: boolean | null;
  media_type: string | null;
  media_url: string;
  metadata: {
    name: string;
    description: string;
    image: string;
    animation_url?: string;
    background_color?: string;
    external_link?: string;
    attributes?: Array<{
      trait_type: string;
      value: string | number;
      display_type?: string;
    }>;
    owner?: string;
  } | null;
  owner: GravityAddressInfo | null;
  thumbnails: string | null;
  token: GravityTokenInfo;
  token_type?: string;
  value?: string;
}

export interface GravityTokenInfo {
  address_hash: string;
  circulating_market_cap: string | null;
  decimals: number | null;
  exchange_rate: string | null;
  holders_count: string;
  icon_url: string | null;
  name: string;
  reputation: string;
  symbol: string;
  total_supply: string;
  type: "ERC-721" | "ERC-1155" | "ERC-20";
  volume_24h: string | null;
}

export interface GravityAddressInfo {
  hash: string;
  ens_domain_name: string | null;
  name: string | null;
  is_contract: boolean;
  is_verified: boolean;
  is_scam: boolean;
  implementations: Array<{ address_hash: string; name: string }>;
  metadata: Record<string, unknown> | null;
  private_tags: string[];
  public_tags: string[];
  proxy_type: string | null;
  reputation: string;
  watchlist_names: string[];
}

export interface GravityPaginatedResponse<T> {
  items: T[];
  next_page_params: {
    unique_token?: number;
    id?: number;
    items_count?: number;
  } | null;
}

export interface GravityTransfer {
  block_hash: string;
  block_number: number;
  from: GravityAddressInfo;
  to: GravityAddressInfo;
  log_index: number;
  method: string | null;
  timestamp: string;
  token: GravityTokenInfo;
  total: {
    decimals: string;
    value: string;
  };
  transaction_hash: string;
  type: string;
}

// ============ API Functions ============

/**
 * Get all NFTs owned by a wallet address
 */
export async function getWalletNFTs(
  walletAddress: string,
  options?: { type?: "ERC-721" | "ERC-1155" },
): Promise<GravityNFTInstance[]> {
  const allNFTs: GravityNFTInstance[] = [];
  let nextPageParams: Record<string, unknown> | null = null;

  do {
    const params = new URLSearchParams();
    if (options?.type) params.set("type", options.type);
    if (nextPageParams) {
      Object.entries(nextPageParams).forEach(([key, value]) => {
        params.set(key, String(value));
      });
    }

    const endpoint = `/addresses/${walletAddress}/nft${params.toString() ? "?" + params.toString() : ""}`;
    const response = await fetchViaProxy(endpoint);

    if (!response.ok) {
      console.error(`[GravityExplorer] Failed to fetch wallet NFTs: ${response.status}`);
      break;
    }

    const data: GravityPaginatedResponse<GravityNFTInstance> = await response.json();
    allNFTs.push(...data.items);
    nextPageParams = data.next_page_params;

    // Safety limit to prevent infinite loops
    if (allNFTs.length > 1000) break;
  } while (nextPageParams);

  return allNFTs;
}

/**
 * Get token/collection info by address
 */
export async function getTokenInfo(tokenAddress: string): Promise<GravityTokenInfo | null> {
  try {
    const response = await fetchViaProxy(`/tokens/${tokenAddress}`);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("[GravityExplorer] Failed to fetch token info:", error);
    return null;
  }
}

/**
 * Get all NFT instances in a collection
 */
export async function getCollectionNFTs(
  collectionAddress: string,
  options?: { maxItems?: number },
): Promise<GravityNFTInstance[]> {
  const allNFTs: GravityNFTInstance[] = [];
  let nextPageParams: Record<string, unknown> | null = null;
  const maxItems = options?.maxItems || 500;

  do {
    const params = new URLSearchParams();
    if (nextPageParams) {
      Object.entries(nextPageParams).forEach(([key, value]) => {
        params.set(key, String(value));
      });
    }

    const endpoint = `/tokens/${collectionAddress}/instances${params.toString() ? "?" + params.toString() : ""}`;
    const response = await fetchViaProxy(endpoint);

    if (!response.ok) {
      console.error(`[GravityExplorer] Failed to fetch collection NFTs: ${response.status}`);
      break;
    }

    const data: GravityPaginatedResponse<GravityNFTInstance> = await response.json();
    allNFTs.push(...data.items);
    nextPageParams = data.next_page_params;

    if (allNFTs.length >= maxItems) break;
  } while (nextPageParams);

  return allNFTs;
}

/**
 * Get a specific NFT instance by collection and token ID
 */
export async function getNFTInstance(collectionAddress: string, tokenId: string): Promise<GravityNFTInstance | null> {
  try {
    const response = await fetchViaProxy(`/tokens/${collectionAddress}/instances/${tokenId}`);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("[GravityExplorer] Failed to fetch NFT instance:", error);
    return null;
  }
}

/**
 * Get NFT transfers for a specific token
 */
export async function getNFTTransfers(collectionAddress: string, tokenId: string): Promise<GravityTransfer[]> {
  try {
    const response = await fetchViaProxy(`/tokens/${collectionAddress}/instances/${tokenId}/transfers`);
    if (!response.ok) return [];
    const data: GravityPaginatedResponse<GravityTransfer> = await response.json();
    return data.items;
  } catch (error) {
    console.error("[GravityExplorer] Failed to fetch NFT transfers:", error);
    return [];
  }
}

/**
 * Get token holders for a collection
 */
export async function getTokenHolders(
  tokenAddress: string,
  options?: { maxItems?: number },
): Promise<Array<{ address: GravityAddressInfo; value: string }>> {
  const holders: Array<{ address: GravityAddressInfo; value: string }> = [];
  let nextPageParams: Record<string, unknown> | null = null;
  const maxItems = options?.maxItems || 100;

  do {
    const params = new URLSearchParams();
    if (nextPageParams) {
      Object.entries(nextPageParams).forEach(([key, value]) => {
        params.set(key, String(value));
      });
    }

    const endpoint = `/tokens/${tokenAddress}/holders${params.toString() ? "?" + params.toString() : ""}`;
    const response = await fetchViaProxy(endpoint);

    if (!response.ok) break;

    const data = await response.json();
    holders.push(...data.items);
    nextPageParams = data.next_page_params;

    if (holders.length >= maxItems) break;
  } while (nextPageParams);

  return holders;
}

/**
 * Get address info (contract or EOA)
 */
export async function getAddressInfo(address: string): Promise<GravityAddressInfo | null> {
  try {
    const response = await fetchViaProxy(`/addresses/${address}`);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("[GravityExplorer] Failed to fetch address info:", error);
    return null;
  }
}

/**
 * Search for tokens by name or symbol
 */
export async function searchTokens(
  query: string,
  type?: "ERC-721" | "ERC-1155" | "ERC-20",
): Promise<GravityTokenInfo[]> {
  try {
    const params = new URLSearchParams({ q: query });
    if (type) params.set("type", type);

    const response = await fetchViaProxy(`/tokens?${params.toString()}`);
    if (!response.ok) return [];

    const data: GravityPaginatedResponse<GravityTokenInfo> = await response.json();
    return data.items;
  } catch (error) {
    console.error("[GravityExplorer] Failed to search tokens:", error);
    return [];
  }
}

/**
 * Get all NFT collections (tokens of type ERC-721 or ERC-1155)
 */
export async function getNFTCollections(options?: {
  maxItems?: number;
  type?: "ERC-721" | "ERC-1155";
}): Promise<GravityTokenInfo[]> {
  const collections: GravityTokenInfo[] = [];
  let nextPageParams: Record<string, unknown> | null = null;
  const maxItems = options?.maxItems || 100;

  do {
    const params = new URLSearchParams();
    params.set("type", options?.type || "ERC-721");
    if (nextPageParams) {
      Object.entries(nextPageParams).forEach(([key, value]) => {
        params.set(key, String(value));
      });
    }

    const endpoint = `/tokens?${params.toString()}`;
    const response = await fetchViaProxy(endpoint);

    if (!response.ok) break;

    const data: GravityPaginatedResponse<GravityTokenInfo> = await response.json();
    collections.push(...data.items);
    nextPageParams = data.next_page_params;

    if (collections.length >= maxItems) break;
  } while (nextPageParams);

  return collections;
}

/**
 * Get transaction info by hash
 */
export async function getTransaction(txHash: string) {
  try {
    const response = await fetchViaProxy(`/transactions/${txHash}`);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("[GravityExplorer] Failed to fetch transaction:", error);
    return null;
  }
}

/**
 * Get contract info and ABI if verified
 */
export async function getContractInfo(address: string) {
  try {
    const response = await fetchViaProxy(`/smart-contracts/${address}`);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error("[GravityExplorer] Failed to fetch contract info:", error);
    return null;
  }
}

// ============ Helper Functions ============

/**
 * Convert Gravity Explorer NFT to our standard format
 */
export function normalizeGravityNFT(nft: GravityNFTInstance) {
  return {
    tokenId: nft.id,
    collectionAddress: nft.token.address_hash.toLowerCase(),
    collectionName: nft.token.name,
    collectionSymbol: nft.token.symbol,
    name: nft.metadata?.name || `${nft.token.name} #${nft.id}`,
    description: nft.metadata?.description || "",
    image: nft.image_url || nft.metadata?.image || "",
    animationUrl: nft.animation_url || nft.metadata?.animation_url || "",
    attributes: nft.metadata?.attributes || [],
    owner: nft.owner?.hash?.toLowerCase() || nft.metadata?.owner?.toLowerCase() || "",
    tokenType: nft.token_type || nft.token.type,
    totalSupply: parseInt(nft.token.total_supply) || 0,
    holdersCount: parseInt(nft.token.holders_count) || 0,
  };
}

export const GravityExplorerAPI = {
  getWalletNFTs,
  getTokenInfo,
  getCollectionNFTs,
  getNFTInstance,
  getNFTTransfers,
  getTokenHolders,
  getAddressInfo,
  searchTokens,
  getNFTCollections,
  getTransaction,
  getContractInfo,
  normalizeGravityNFT,
};

export default GravityExplorerAPI;
