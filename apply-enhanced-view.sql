-- =====================================================
-- MANUAL MIGRATION: Enhanced NFT Enriched View
-- Run this in Supabase Dashboard > SQL Editor
-- =====================================================

-- Drop existing view
DROP VIEW IF EXISTS nft_enriched_view;

-- Create enhanced view with data from both marketplaces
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
  
  -- External marketplace (OpenMarket) data
  em.id as external_marketplace_id,
  em.price as external_marketplace_price,
  em.listing_type as external_listing_type,
  em.listing_status as external_listing_status,
  em.seller_address as external_seller_address,
  em.buyer_address as external_buyer_address,
  em.marketplace_name as external_marketplace_name,
  em.is_active as external_is_active,
  em.list_id as external_list_id,
  em.transaction_hash as external_tx_hash,
  em.block_number as external_block_number,
  
  -- Lumio marketplace (marketplace_items) data
  mi.id as lumio_marketplace_id,
  mi.price as lumio_marketplace_price,
  mi.listing_type as lumio_listing_type,
  mi.seller_wallet_address as lumio_seller_address,
  mi.is_active as lumio_is_active,
  mi.contract_address as lumio_contract_address,
  mi.token_id as lumio_token_id,
  
  -- Legacy fields for backward compatibility (use external marketplace data)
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
    WHEN em.is_active = true OR mi.is_active = true THEN true 
    ELSE false 
  END as has_active_listing,
  
  -- Effective price: prefer external > lumio > base price
  COALESCE(
    CASE WHEN em.is_active = true THEN em.price ELSE NULL END,
    CASE WHEN mi.is_active = true THEN mi.price ELSE NULL END,
    nm.price
  ) as effective_price,
  
  -- Which marketplace is the NFT listed on
  CASE 
    WHEN em.is_active = true THEN 'external'
    WHEN mi.is_active = true THEN 'lumio'
    ELSE NULL 
  END as active_marketplace

FROM nft_metadata nm

-- Join with external marketplace (OpenMarket)
LEFT JOIN external_marketplace_items em 
  ON nm.collection_address = em.collection_address 
  AND nm.token_id::text = em.token_id
  AND em.is_active = true

-- Join with Lumio marketplace
LEFT JOIN marketplace_items mi
  ON nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
  AND mi.is_active = true;

-- Create indexes on both marketplace tables for better join performance
CREATE INDEX IF NOT EXISTS idx_external_marketplace_compound 
ON external_marketplace_items(collection_address, token_id, is_active) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_lumio_marketplace_compound 
ON marketplace_items(contract_address, token_id, is_active) 
WHERE is_active = true;

-- Add comment for documentation
COMMENT ON VIEW nft_enriched_view IS 
'Enhanced view combining NFT metadata with active listings from BOTH marketplaces:
- external_marketplace_items (OpenMarket)
- marketplace_items (Lumio Factory Marketplace)
Use this for instant NFT data with marketplace status from all sources.';

-- Grant permissions
GRANT SELECT ON nft_enriched_view TO authenticated;
GRANT SELECT ON nft_enriched_view TO anon;

-- =====================================================
-- Verification Query - Run this to confirm it works
-- =====================================================
SELECT 
  COUNT(*) as total_nfts,
  COUNT(lumio_marketplace_id) as lumio_listings,
  COUNT(external_marketplace_id) as external_listings
FROM nft_enriched_view;
