-- ============================================================================
-- Fix Marketplace Listings - Re-activate NFTs held by marketplace
-- ============================================================================
-- Problem: The sync-nft-metadata edge function set owner_address to marketplace
-- contract address when NFTs are listed (because ownerOf returns marketplace).
-- This triggered the sync_marketplace_items trigger which deactivated listings.
--
-- Solution: Find NFTs owned by marketplace contracts and re-activate their listings
-- ============================================================================

-- V1 Marketplace address
-- 0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473

-- Step 1: Update nft_metadata to mark these as listed
UPDATE nft_metadata
SET 
  is_listed = true,
  last_synced_at = NOW()
WHERE LOWER(owner_address) = LOWER('0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473');

-- Step 2: First, delete duplicate inactive entries (keep only one per token)
-- This handles the unique constraint violation
WITH duplicates AS (
  SELECT id, 
    ROW_NUMBER() OVER (
      PARTITION BY token_id, contract_address 
      ORDER BY 
        is_active DESC,  -- Keep active ones first
        created_at DESC  -- Then newest
    ) as rn
  FROM marketplace_items
)
DELETE FROM marketplace_items
WHERE id IN (
  SELECT id FROM duplicates WHERE rn > 1
);

-- Step 3: Now re-activate marketplace_items for NFTs owned by marketplace
UPDATE marketplace_items
SET 
  is_active = true,
  updated_at = NOW()
WHERE LOWER(contract_address) IN (
  SELECT LOWER(collection_address) 
  FROM nft_metadata 
  WHERE LOWER(owner_address) = LOWER('0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473')
)
AND token_id IN (
  SELECT token_id 
  FROM nft_metadata 
  WHERE LOWER(owner_address) = LOWER('0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473')
);

-- Verify the fix
SELECT 
  mi.contract_address,
  mi.token_id,
  mi.is_active,
  mi.price,
  nm.owner_address,
  nm.is_listed
FROM marketplace_items mi
JOIN nft_metadata nm ON LOWER(mi.contract_address) = LOWER(nm.collection_address) AND mi.token_id = nm.token_id
WHERE LOWER(nm.owner_address) = LOWER('0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473');
