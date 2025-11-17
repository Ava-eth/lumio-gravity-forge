-- ============================================================================
-- MARKETPLACE_ITEMS SYNCHRONIZATION
-- ============================================================================
-- This migration ensures marketplace_items table is automatically populated
-- when NFTs are listed via nft_metadata.is_listed changes
-- 
-- KEY CONCEPT:
-- - seller_wallet_address = marketplace contract (escrow)
-- - seller_id = actual user who owns/lists the NFT (UUID from users table)
-- ============================================================================

-- ============================================================================
-- ADD SELLER_ADDRESS COLUMN TO NFT_METADATA
-- ============================================================================
-- Track the original seller when NFT is listed (before transfer to escrow)
ALTER TABLE nft_metadata ADD COLUMN IF NOT EXISTS seller_address TEXT;

CREATE INDEX IF NOT EXISTS idx_nft_metadata_seller ON nft_metadata(seller_address);

COMMENT ON COLUMN nft_metadata.seller_address IS 
'Original owner wallet address when NFT was listed (before transfer to marketplace escrow contract)';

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
  v_seller_id uuid;
  v_listing_type text;
BEGIN
  -- Get seller wallet from owner_address BEFORE listing (OLD.owner_address)
  -- When listed, owner_address changes to marketplace contract (escrow)
  -- So we need to track the ORIGINAL owner who is listing the NFT
  
  IF TG_OP = 'UPDATE' THEN
    -- NFT is being LISTED (is_listed changes to true)
    IF NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL) THEN
      
      -- Store the ORIGINAL owner's wallet (before transfer to marketplace contract)
      -- This is the actual seller
      v_seller_wallet := OLD.owner_address;
      
      -- Update nft_metadata to track the original seller
      UPDATE nft_metadata
      SET seller_address = v_seller_wallet
      WHERE collection_address = NEW.collection_address
      AND token_id = NEW.token_id;
      
      -- Get seller's user ID from users table
      SELECT id INTO v_seller_id
      FROM users
      WHERE LOWER(wallet_address) = LOWER(v_seller_wallet);
      
      -- Try to get nft_id from nfts table (if it exists)
      SELECT id INTO v_nft_id
      FROM nfts
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
      LIMIT 1;
      
      -- Determine listing type (check if it's an auction)
      -- You can add auction detection logic here based on your contract
      v_listing_type := 'fixed_price'; -- Default, modify if you have auction detection
      
      -- Insert or update marketplace_items
      INSERT INTO marketplace_items (
        nft_id,
        seller_id,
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
        v_seller_id, -- The actual seller's user ID
        v_seller_wallet, -- The actual seller's wallet address (NOT the marketplace contract!)
        COALESCE(NEW.price, 0),
        'G', -- Default currency
        v_listing_type,
        true,
        NEW.token_id,
        NEW.collection_address,
        NOW(),
        NOW()
      )
      ON CONFLICT (token_id, contract_address) 
      WHERE is_active = true
      DO UPDATE SET
        seller_id = EXCLUDED.seller_id,
        seller_wallet_address = EXCLUDED.seller_wallet_address,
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

-- First, update nft_metadata to set seller_address for currently listed NFTs
-- We'll use a subquery to find the historical owner before listing
-- Since we don't have history, we'll need to handle this carefully

-- Populate marketplace_items with currently listed NFTs from nft_metadata
INSERT INTO marketplace_items (
  nft_id,
  seller_id,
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
  NULL, -- nft_id: NULL since most NFTs are in nft_metadata, not nfts table
  NULL, -- seller_id: NULL for backfill since we don't have historical seller data
  nm.owner_address, -- seller_wallet_address: marketplace contract (escrow)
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

-- Note: Existing listings won't have seller_id populated
-- New listings (from now on) will have seller_id properly set by the trigger

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check how many items were inserted:
-- SELECT COUNT(*) FROM marketplace_items WHERE is_active = true;

-- Compare with nft_metadata:
-- SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true;

-- View synced items:
-- SELECT * FROM marketplace_items ORDER BY created_at DESC LIMIT 10;
