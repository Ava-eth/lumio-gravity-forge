-- CRITICAL FIX: Add foreign key relationship and fix type mismatch
-- Problem: external_marketplace_items.token_id is TEXT, nft_metadata.token_id is BIGINT
-- Solution: Add proper foreign key with type casting in view

-- Step 1: Drop old view if exists
DROP VIEW IF EXISTS nft_enriched_view;

-- Step 2: Add foreign key constraint (optional but helps Supabase understand relationship)
-- Note: This requires token_id to be consistent, so we'll handle this in the view layer

-- Step 3: Create enriched view with proper type casting
CREATE VIEW nft_enriched_view AS
SELECT 
  nm.id,
  nm.collection_address,
  nm.token_id,
  nm.name,
  nm.description,
  nm.image_url,
  nm.metadata_uri,
  nm.owner_address,
  nm.attributes,
  nm.created_at,
  nm.updated_at,
  nm.last_synced_at,
  nm.is_listed,
  nm.price as nft_price,
  -- Marketplace data from external_marketplace_items
  em.id as marketplace_id,
  em.price as marketplace_price,
  em.listing_type,
  em.listing_status,
  em.seller_address,
  em.buyer_address,
  em.marketplace_name,
  em.is_active as marketplace_is_active,
  em.transaction_hash as marketplace_tx_hash,
  em.block_number as marketplace_block,
  -- Computed fields
  CASE 
    WHEN em.is_active = true THEN true 
    ELSE false 
  END as has_active_listing,
  COALESCE(em.price, nm.price) as effective_price
FROM nft_metadata nm
LEFT JOIN external_marketplace_items em 
  ON nm.collection_address = em.collection_address 
  AND nm.token_id::text = em.token_id  -- Cast BIGINT to TEXT for join
  AND em.is_active = true;

-- Step 4: Create compound index on external_marketplace_items for fast lookups
CREATE INDEX IF NOT EXISTS idx_external_marketplace_compound 
ON external_marketplace_items(collection_address, token_id, is_active) 
WHERE is_active = true;

-- Step 5: Create compound index on nft_metadata for fast joins
CREATE INDEX IF NOT EXISTS idx_nft_metadata_compound 
ON nft_metadata(collection_address, token_id, owner_address);

-- Step 6: Grant permissions
GRANT SELECT ON nft_enriched_view TO authenticated, anon;

-- Verification query (run manually to test)
-- SELECT COUNT(*) as total_nfts, 
--        COUNT(marketplace_id) as nfts_with_listings 
-- FROM nft_enriched_view;
