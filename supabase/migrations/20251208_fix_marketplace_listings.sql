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

-- Step 2: Re-activate marketplace_items for these NFTs
UPDATE marketplace_items mi
SET 
  is_active = true,
  updated_at = NOW()
FROM nft_metadata nm
WHERE LOWER(mi.contract_address) = LOWER(nm.collection_address)
  AND mi.token_id = nm.token_id
  AND LOWER(nm.owner_address) = LOWER('0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473');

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
