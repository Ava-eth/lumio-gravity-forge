-- Add collection verification status filtering to marketplace
-- This allows unverified collections to be hidden from marketplace listings

-- ============================================================================
-- STEP 1: Update nft_enriched_view to include collection verification status
-- ============================================================================

DROP VIEW IF EXISTS nft_enriched_view;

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
  
  -- Legacy fields for backward compatibility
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
  
  -- ✨ NEW: Collection verification status from user_contracts (Lumio Factory)
  COALESCE(uc.is_verified, false) as collection_is_verified,
  
  -- Computed fields
  CASE 
    WHEN em.is_active = true OR mi.is_active = true THEN true 
    ELSE false 
  END as has_active_listing,
  
  COALESCE(
    CASE WHEN em.is_active = true THEN em.price ELSE NULL END,
    CASE WHEN mi.is_active = true THEN mi.price ELSE NULL END,
    nm.price
  ) as effective_price,
  
  CASE 
    WHEN em.is_active = true THEN 'external'
    WHEN mi.is_active = true THEN 'lumio'
    ELSE NULL 
  END as active_marketplace

FROM nft_metadata nm

-- Join with user_contracts to get verification status for Lumio Factory collections
LEFT JOIN user_contracts uc
  ON LOWER(nm.collection_address) = LOWER(uc.contract_address)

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

-- Grant permissions
GRANT SELECT ON nft_enriched_view TO authenticated;
GRANT SELECT ON nft_enriched_view TO anon;

-- ============================================================================
-- STEP 2: Add is_verified column to external_marketplace_items for fast filtering
-- This is denormalized but provides much faster queries than joins
-- ============================================================================

-- Add column if it doesn't exist
ALTER TABLE external_marketplace_items 
ADD COLUMN IF NOT EXISTS collection_is_verified boolean DEFAULT true;

-- Create index for fast filtering
CREATE INDEX IF NOT EXISTS idx_external_marketplace_verified 
ON external_marketplace_items(collection_is_verified, is_active) 
WHERE is_active = true;

-- ============================================================================
-- STEP 3: Create function to sync verification status to marketplace items
-- Call this when a collection is verified/unverified
-- ============================================================================

CREATE OR REPLACE FUNCTION sync_collection_verification_status(
  p_collection_address text,
  p_is_verified boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Update external_marketplace_items for this collection
  UPDATE external_marketplace_items
  SET collection_is_verified = p_is_verified,
      updated_at = now()
  WHERE LOWER(collection_address) = LOWER(p_collection_address);
  
  -- Log the update
  RAISE NOTICE 'Updated verification status for collection % to %', p_collection_address, p_is_verified;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION sync_collection_verification_status(text, boolean) TO authenticated;

-- ============================================================================
-- STEP 4: Create trigger to auto-sync when user_contracts.is_verified changes
-- ============================================================================

CREATE OR REPLACE FUNCTION trigger_sync_verification_on_user_contracts()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- When is_verified changes, sync to external_marketplace_items
  IF OLD.is_verified IS DISTINCT FROM NEW.is_verified THEN
    PERFORM sync_collection_verification_status(NEW.contract_address, NEW.is_verified);
  END IF;
  RETURN NEW;
END;
$$;

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS trigger_user_contracts_verification_sync ON user_contracts;

-- Create trigger
CREATE TRIGGER trigger_user_contracts_verification_sync
AFTER UPDATE OF is_verified ON user_contracts
FOR EACH ROW
EXECUTE FUNCTION trigger_sync_verification_on_user_contracts();

-- ============================================================================
-- STEP 5: Also handle external_contracts verification sync
-- ============================================================================

CREATE OR REPLACE FUNCTION trigger_sync_verification_on_external_contracts()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF OLD.is_verified IS DISTINCT FROM NEW.is_verified THEN
    PERFORM sync_collection_verification_status(NEW.contract_address, NEW.is_verified);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_external_contracts_verification_sync ON external_contracts;

CREATE TRIGGER trigger_external_contracts_verification_sync
AFTER UPDATE OF is_verified ON external_contracts
FOR EACH ROW
EXECUTE FUNCTION trigger_sync_verification_on_external_contracts();

-- ============================================================================
-- STEP 6: Initialize verification status for existing marketplace items
-- ============================================================================

-- Sync from user_contracts (Lumio Factory collections)
UPDATE external_marketplace_items emi
SET collection_is_verified = COALESCE(uc.is_verified, true)
FROM user_contracts uc
WHERE LOWER(emi.collection_address) = LOWER(uc.contract_address);

-- Sync from external_contracts
UPDATE external_marketplace_items emi
SET collection_is_verified = COALESCE(ec.is_verified, true)
FROM external_contracts ec
WHERE LOWER(emi.collection_address) = LOWER(ec.contract_address);

-- Add comment for documentation
COMMENT ON VIEW nft_enriched_view IS 
'Enhanced view combining NFT metadata with marketplace data and collection verification status.
- collection_is_verified: true if collection is verified, false otherwise
- Use WHERE collection_is_verified = true to filter out unverified collections';

COMMENT ON COLUMN external_marketplace_items.collection_is_verified IS 
'Denormalized verification status from user_contracts/external_contracts. Auto-synced via triggers.';

-- ============================================================================
-- STEP 7: Update get_public_live_contracts to filter by is_verified
-- This ensures unverified collections don't show on /live page
-- ============================================================================

DROP FUNCTION IF EXISTS public.get_public_live_contracts();

CREATE FUNCTION public.get_public_live_contracts()
RETURNS TABLE(
  contract_id uuid, 
  contract_address text, 
  contract_name text, 
  contract_symbol text, 
  max_supply bigint, 
  mint_price numeric, 
  total_minted bigint, 
  deployed_at timestamp with time zone, 
  is_verified boolean, 
  base_uri text, 
  display_image text,
  creator_wallet text, 
  creator_name text, 
  creator_avatar text,
  is_verified_creator boolean,
  mint_start_date timestamp with time zone,
  mint_end_date timestamp with time zone,
  is_featured boolean,
  display_priority integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  SELECT 
    uc.id as contract_id,
    uc.contract_address,
    uc.contract_name,
    uc.contract_symbol,
    uc.max_supply,
    uc.mint_price,
    uc.total_minted,
    uc.deployed_at,
    uc.is_verified,
    uc.base_uri,
    uc.display_image,
    u.wallet_address as creator_wallet,
    u.display_name as creator_name,
    u.avatar_url as creator_avatar,
    u.is_verified_creator,
    uc.mint_start_date,
    uc.mint_end_date,
    uc.is_featured,
    uc.display_priority
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  WHERE uc.is_public = true
    AND uc.is_verified = true  -- ✨ NEW: Only show verified collections
    AND uc.base_uri IS NOT NULL
    AND uc.base_uri != ''
  ORDER BY 
    uc.display_priority DESC,
    uc.is_featured DESC,
    uc.deployed_at DESC;
END;
$function$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.get_public_live_contracts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_live_contracts() TO anon;
