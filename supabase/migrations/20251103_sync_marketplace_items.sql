-- ============================================================================
-- MARKETPLACE_ITEMS SYNCHRONIZATION
-- ============================================================================
-- This migration ensures marketplace_items table is automatically populated
-- when NFTs are listed via nft_metadata.is_listed changes
-- ============================================================================

-- ============================================================================
-- FIX: Make nft_id nullable in marketplace_items
-- ============================================================================
-- The app uses nft_metadata, not nfts table, so nft_id may not exist
ALTER TABLE marketplace_items ALTER COLUMN nft_id DROP NOT NULL;

-- ============================================================================
-- CREATE TRIGGER TO SYNC LISTINGS TO MARKETPLACE_ITEMS
-- ============================================================================

CREATE OR REPLACE FUNCTION sync_marketplace_items()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_nft_id uuid;
  v_seller_wallet text;
BEGIN
  -- Get seller wallet from owner_address before listing (OLD.owner_address)
  -- When listed, owner_address changes to marketplace contract
  -- So we need to track the original owner
  
  IF TG_OP = 'UPDATE' THEN
    -- NFT is being LISTED (is_listed changes to true)
    IF NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL) THEN
      
      -- Get the original owner (before transfer to marketplace contract)
      -- If owner_address is already marketplace contract, use OLD.owner_address
      v_seller_wallet := CASE 
        WHEN LOWER(NEW.owner_address) LIKE '%marketplace%' OR LOWER(NEW.owner_address) = LOWER('0xYOUR_MARKETPLACE_CONTRACT')
        THEN OLD.owner_address
        ELSE NEW.owner_address
      END;
      
      -- Try to get nft_id from nfts table (if it exists)
      SELECT id INTO v_nft_id
      FROM nfts
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
      LIMIT 1;
      
      -- Insert or update marketplace_items
      INSERT INTO marketplace_items (
        nft_id,
        seller_wallet_address,
        price,
        currency,
        listing_type,
        is_active,
        token_id,
        contract_address,
        created_at,
        updated_at
      ) VALUES (
        v_nft_id, -- May be NULL if nft doesn't exist in nfts table
        COALESCE(v_seller_wallet, OLD.owner_address),
        COALESCE(NEW.price, 0),
        'G', -- Default currency
        'fixed_price',
        true,
        NEW.token_id,
        NEW.collection_address,
        NOW(),
        NOW()
      )
      ON CONFLICT (token_id, contract_address) 
      WHERE is_active = true
      DO UPDATE SET
        price = EXCLUDED.price,
        is_active = true,
        updated_at = NOW();
      
    -- NFT is being DELISTED (is_listed changes to false)
    ELSIF NEW.is_listed = false AND OLD.is_listed = true THEN
      
      -- Mark marketplace item as inactive
      UPDATE marketplace_items
      SET 
        is_active = false,
        updated_at = NOW()
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
      AND is_active = true;
      
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS trigger_sync_marketplace_items ON nft_metadata;
CREATE TRIGGER trigger_sync_marketplace_items
  AFTER UPDATE OF is_listed, price
  ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION sync_marketplace_items();

COMMENT ON FUNCTION sync_marketplace_items() IS
'Automatically syncs nft_metadata listings to marketplace_items table for marketplace queries';

-- ============================================================================
-- ADD UNIQUE CONSTRAINT TO MARKETPLACE_ITEMS
-- ============================================================================

-- Add constraint to prevent duplicate active listings
CREATE UNIQUE INDEX IF NOT EXISTS idx_marketplace_items_active_listing 
ON marketplace_items(token_id, contract_address)
WHERE is_active = true;

COMMENT ON INDEX idx_marketplace_items_active_listing IS
'Ensures only one active listing per NFT (token_id + contract_address combination)';

-- ============================================================================
-- BACKFILL EXISTING LISTINGS
-- ============================================================================

-- Populate marketplace_items with currently listed NFTs from nft_metadata
INSERT INTO marketplace_items (
  seller_wallet_address,
  price,
  currency,
  listing_type,
  is_active,
  token_id,
  contract_address,
  created_at,
  updated_at
)
SELECT 
  nm.owner_address,
  COALESCE(nm.price, 0),
  'G', -- Default currency
  'fixed_price',
  true,
  nm.token_id,
  nm.collection_address,
  NOW(),
  NOW()
FROM nft_metadata nm
WHERE nm.is_listed = true
ON CONFLICT (token_id, contract_address) 
WHERE is_active = true
DO UPDATE SET
  price = EXCLUDED.price,
  seller_wallet_address = EXCLUDED.seller_wallet_address,
  is_active = true,
  updated_at = NOW();

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check how many items were inserted:
-- SELECT COUNT(*) FROM marketplace_items WHERE is_active = true;

-- Compare with nft_metadata:
-- SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true;

-- View synced items:
-- SELECT * FROM marketplace_items ORDER BY created_at DESC LIMIT 10;
