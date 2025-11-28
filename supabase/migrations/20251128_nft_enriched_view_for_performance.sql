-- Performance Optimization: NFT Enriched View
-- This view joins nft_metadata with marketplace data for fast queries
-- Eliminates need for individual blockchain calls per NFT

-- Drop view if exists (for idempotency)
DROP VIEW IF EXISTS nft_enriched_view;

-- Create enriched view with marketplace data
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
  em.list_id,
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
  AND nm.token_id::text = em.token_id
  AND em.is_active = true;

-- Create index on the underlying table for better join performance
CREATE INDEX IF NOT EXISTS idx_external_marketplace_compound 
ON external_marketplace_items(collection_address, token_id, is_active) 
WHERE is_active = true;

-- Add comment for documentation
COMMENT ON VIEW nft_enriched_view IS 
'Optimized view combining NFT metadata with active marketplace listings. 
Use this instead of making individual blockchain calls for marketplace status.';

-- Grant permissions
GRANT SELECT ON nft_enriched_view TO authenticated;
GRANT SELECT ON nft_enriched_view TO anon;
