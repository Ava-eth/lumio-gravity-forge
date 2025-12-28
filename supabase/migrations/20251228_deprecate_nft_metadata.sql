-- Migration: Deprecate nft_metadata table and nft_enriched_view
-- Date: 2025-12-28
-- 
-- IMPORTANT: This migration marks nft_metadata as deprecated.
-- NFT metadata is now fetched from Gravity Explorer API:
-- https://explorer.gravity.xyz/api/v2/tokens/{collection}/instances/{tokenId}
--
-- The nft_metadata table (82k+ rows) is no longer being written to.
-- This migration does NOT drop the table yet - we keep it for safety.
-- Run cleanup_nft_metadata_drop.sql after verifying everything works.

-- Step 1: Add deprecation comment to table
COMMENT ON TABLE nft_metadata IS 'DEPRECATED: This table is no longer used. NFT metadata is now fetched from Gravity Explorer API. See useGravityNFTsWithListings.ts hook.';

-- Step 2: Add deprecation comment to view
COMMENT ON VIEW nft_enriched_view IS 'DEPRECATED: This view is no longer used. Use marketplace_items table joined with Gravity Explorer API data instead.';

-- Step 3: Create new optimized view for marketplace listings
-- This view joins marketplace_items with user_contracts for collection info
-- NFT metadata is fetched at runtime from Gravity API
CREATE OR REPLACE VIEW marketplace_listings_active AS
SELECT 
  mi.id,
  mi.contract_address,
  mi.token_id,
  mi.seller_wallet_address,
  mi.price,
  mi.listing_type,
  mi.is_active,
  mi.is_private,
  mi.allowed_buyer,
  mi.marketplace_contract,
  mi.auction_end_time,
  mi.highest_bid,
  mi.highest_bidder_wallet,
  mi.created_at,
  mi.updated_at,
  uc.contract_name AS collection_name,
  uc.symbol AS collection_symbol,
  uc.creator_address
FROM marketplace_items mi
LEFT JOIN user_contracts uc ON mi.contract_address = uc.contract_address
WHERE mi.is_active = true;

COMMENT ON VIEW marketplace_listings_active IS 'Active marketplace listings. NFT metadata should be fetched from Gravity Explorer API using contract_address and token_id.';

-- Step 4: Log migration
DO $$
BEGIN
  RAISE NOTICE 'Migration 20251228_deprecate_nft_metadata completed';
  RAISE NOTICE 'nft_metadata table is now DEPRECATED - use Gravity Explorer API';
  RAISE NOTICE 'nft_enriched_view is now DEPRECATED - use marketplace_listings_active view';
END $$;
