/**
 * Utility functions for extracting and processing NFT rarity data
 */

/**
 * Extract rarity information from NFT metadata attributes
 * 
 * Supports multiple formats:
 * 1. Direct rarity fields in metadata root (from indexer API)
 * 2. Rarity attributes in metadata.attributes array (from on-chain metadata)
 * 
 * @param metadata - NFT metadata object
 * @returns Object with rarity_score and rarity_rank, or null values if not found
 */
export function extractRarityData(metadata: any): {
  rarity_score: number | null;
  rarity_rank: number | null;
  external_url: string | null;
  animation_url: string | null;
} {
  // Initialize with null values
  let rarity_score: number | null = null;
  let rarity_rank: number | null = null;
  let external_url: string | null = null;
  let animation_url: string | null = null;

  if (!metadata) {
    return { rarity_score, rarity_rank, external_url, animation_url };
  }

  // 1. Check for direct fields (from indexer API or database)
  if (metadata.rarity_score !== undefined && metadata.rarity_score !== null) {
    rarity_score = Number(metadata.rarity_score);
  }
  if (metadata.rarity_rank !== undefined && metadata.rarity_rank !== null) {
    rarity_rank = Number(metadata.rarity_rank);
  }
  if (metadata.external_url) {
    external_url = String(metadata.external_url);
  }
  if (metadata.animation_url) {
    animation_url = String(metadata.animation_url);
  }

  // 2. Check attributes array for rarity data (common in NFT metadata)
  if (Array.isArray(metadata.attributes)) {
    for (const attr of metadata.attributes) {
      if (!attr || typeof attr !== 'object') continue;

      const traitType = String(attr.trait_type || attr.name || '').toLowerCase();
      const value = attr.value;

      // Match common rarity attribute names
      if (traitType.includes('rarity') && traitType.includes('score')) {
        rarity_score = Number(value);
      } else if (traitType.includes('rarity') && traitType.includes('rank')) {
        rarity_rank = Number(value);
      } else if (traitType === 'rarity score') {
        rarity_score = Number(value);
      } else if (traitType === 'rarity rank' || traitType === 'rank') {
        rarity_rank = Number(value);
      }
    }
  }

  // 3. Validate numbers (ensure they're valid)
  if (rarity_score !== null && (isNaN(rarity_score) || rarity_score < 0)) {
    rarity_score = null;
  }
  if (rarity_rank !== null && (isNaN(rarity_rank) || rarity_rank < 1)) {
    rarity_rank = null;
  }

  return { rarity_score, rarity_rank, external_url, animation_url };
}

/**
 * Format rarity rank for display
 * @param rank - Rarity rank number
 * @returns Formatted string like "#1", "#42", etc.
 */
export function formatRarityRank(rank: number | null | undefined): string {
  if (!rank || rank < 1) return '—';
  return `#${rank}`;
}

/**
 * Format rarity score for display
 * @param score - Rarity score number
 * @param decimals - Number of decimal places (default: 2)
 * @returns Formatted string like "123.45"
 */
export function formatRarityScore(score: number | null | undefined, decimals: number = 2): string {
  if (score === null || score === undefined || isNaN(score)) return '—';
  return score.toFixed(decimals);
}

/**
 * Get rarity badge color based on rank
 * @param rank - Rarity rank
 * @param totalSupply - Total collection supply
 * @returns Tailwind color class
 */
export function getRarityBadgeColor(rank: number | null, totalSupply?: number): string {
  if (!rank || !totalSupply) return 'text-gray-500';
  
  const percentile = (rank / totalSupply) * 100;
  
  if (percentile <= 1) return 'text-yellow-400'; // Top 1% - Legendary
  if (percentile <= 5) return 'text-purple-400'; // Top 5% - Epic
  if (percentile <= 10) return 'text-blue-400'; // Top 10% - Rare
  if (percentile <= 25) return 'text-green-400'; // Top 25% - Uncommon
  return 'text-gray-400'; // Common
}

/**
 * Get rarity tier label
 * @param rank - Rarity rank
 * @param totalSupply - Total collection supply
 * @returns Tier label like "Legendary", "Epic", etc.
 */
export function getRarityTier(rank: number | null, totalSupply?: number): string {
  if (!rank || !totalSupply) return 'Unknown';
  
  const percentile = (rank / totalSupply) * 100;
  
  if (percentile <= 1) return 'Legendary';
  if (percentile <= 5) return 'Epic';
  if (percentile <= 10) return 'Rare';
  if (percentile <= 25) return 'Uncommon';
  return 'Common';
}
