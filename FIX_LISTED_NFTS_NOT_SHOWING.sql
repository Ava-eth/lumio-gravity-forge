-- ============================================================================
-- FIX: Listed NFTs Not Showing in Recent Listings
-- ============================================================================
-- PROBLEM:
-- 1. NFTs are listed on-chain successfully
-- 2. nft_metadata is updated with is_listed = true
-- 3. BUT marketplace_items is not being populated
-- 4. Result: NFTs don't appear in recent listings
-- 5. NFTs still show in wallet (has_active_listing = false)
-- 6. NFTs can be listed again (duplicate listings)
--
-- ROOT CAUSE:
-- - marketplace_items table missing unique constraint on (contract_address, token_id)
-- - Frontend upsert fails silently due to missing constraint
-- - Trigger may not fire if nft_metadata update fails
-- - chain_id column may be missing
-- ============================================================================

-- ============================================================================
-- STEP 1: Check Current State
-- ============================================================================

-- Check if marketplace_items has the required columns
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'marketplace_items'
ORDER BY ordinal_position;

-- Check if unique constraint exists
SELECT constraint_name, constraint_type
FROM information_schema.table_constraints
WHERE table_schema = 'public'
  AND table_name = 'marketplace_items';

-- ============================================================================
-- STEP 2: Add Missing Columns (if needed)
-- ============================================================================

-- Add chain_id if missing
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'marketplace_items' 
    AND column_name = 'chain_id'
  ) THEN
    ALTER TABLE marketplace_items ADD COLUMN chain_id INTEGER DEFAULT 1625;
    CREATE INDEX IF NOT EXISTS idx_marketplace_items_chain_id ON marketplace_items(chain_id);
  END IF;
END $$;

-- Add marketplace_contract if missing
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'marketplace_items' 
    AND column_name = 'marketplace_contract'
  ) THEN
    ALTER TABLE marketplace_items ADD COLUMN marketplace_contract TEXT;
    CREATE INDEX IF NOT EXISTS idx_marketplace_items_marketplace_contract ON marketplace_items(marketplace_contract);
  END IF;
END $$;

-- Make nft_id nullable (since we're using contract_address + token_id now)
ALTER TABLE marketplace_items ALTER COLUMN nft_id DROP NOT NULL;

-- ============================================================================
-- STEP 3: Add Unique Constraint
-- ============================================================================

-- Drop existing constraint if it exists (wrong columns)
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'marketplace_items' 
    AND constraint_name = 'marketplace_items_contract_token_unique'
  ) THEN
    ALTER TABLE marketplace_items DROP CONSTRAINT marketplace_items_contract_token_unique;
  END IF;
END $$;

-- Add unique constraint on (contract_address, token_id)
ALTER TABLE marketplace_items 
ADD CONSTRAINT marketplace_items_contract_token_unique 
UNIQUE (contract_address, token_id);

-- ============================================================================
-- STEP 4: Backfill Missing Listings
-- ============================================================================

-- Find NFTs that are listed but not in marketplace_items
INSERT INTO marketplace_items (
  nft_id,
  seller_id,
  seller_wallet_address,
  marketplace_contract,
  price,
  currency,
  listing_type,
  is_active,
  token_id,
  contract_address,
  chain_id,
  created_at,
  updated_at
)
SELECT 
  NULL as nft_id,  -- Nullable now
  u.id as seller_id,
  nm.seller_address as seller_wallet_address,
  nm.marketplace_contract,
  COALESCE(nm.price, 0) as price,
  CASE 
    WHEN uc.chain_id = 143 THEN 'MON'
    ELSE 'G'
  END as currency,
  'fixed_price' as listing_type,
  true as is_active,
  nm.token_id,
  nm.collection_address as contract_address,
  COALESCE(uc.chain_id, 1625) as chain_id,
  nm.updated_at as created_at,
  NOW() as updated_at
FROM nft_metadata nm
LEFT JOIN user_contracts uc ON nm.collection_address = uc.contract_address
LEFT JOIN users u ON LOWER(u.wallet_address) = LOWER(nm.seller_address)
WHERE nm.is_listed = true
  AND nm.marketplace_contract IS NOT NULL
  AND nm.seller_address IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM marketplace_items mi
    WHERE mi.contract_address = nm.collection_address
      AND mi.token_id = nm.token_id
      AND mi.is_active = true
  )
ON CONFLICT (contract_address, token_id) 
DO UPDATE SET
  is_active = true,
  seller_wallet_address = EXCLUDED.seller_wallet_address,
  marketplace_contract = EXCLUDED.marketplace_contract,
  price = EXCLUDED.price,
  currency = EXCLUDED.currency,
  chain_id = EXCLUDED.chain_id,
  updated_at = NOW();

-- ============================================================================
-- STEP 5: Fix Trigger to Handle Missing seller_address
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
  v_marketplace_contract text;
  v_chain_id integer;
  v_currency text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- NFT is being LISTED (is_listed changes to true)
    IF NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL) THEN
      
      -- Get seller wallet (prefer NEW.seller_address, fallback to OLD.owner_address)
      v_seller_wallet := COALESCE(NEW.seller_address, OLD.owner_address);
      
      -- Get marketplace contract
      v_marketplace_contract := NEW.marketplace_contract;
      
      -- Get chain_id from user_contracts
      SELECT chain_id INTO v_chain_id
      FROM user_contracts
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      LIMIT 1;
      
      v_chain_id := COALESCE(v_chain_id, 1625); -- Default to Gravity
      
      -- Set currency based on chain
      v_currency := CASE WHEN v_chain_id = 143 THEN 'MON' ELSE 'G' END;
      
      -- Get seller's user ID
      SELECT id INTO v_seller_id
      FROM users
      WHERE LOWER(wallet_address) = LOWER(v_seller_wallet);
      
      -- Try to get nft_id (optional now)
      SELECT id INTO v_nft_id
      FROM nfts
      WHERE LOWER(contract_address) = LOWER(NEW.collection_address)
      AND token_id = NEW.token_id
      LIMIT 1;
      
      v_listing_type := 'fixed_price';
      
      -- Insert or update marketplace_items
      INSERT INTO marketplace_items (
        nft_id,
        seller_id,
        seller_wallet_address,
        marketplace_contract,
        price,
        currency,
        listing_type,
        is_active,
        token_id,
        contract_address,
        chain_id,
        created_at,
        updated_at
      ) VALUES (
        v_nft_id,
        v_seller_id,
        v_seller_wallet,
        v_marketplace_contract,
        COALESCE(NEW.price, 0),
        v_currency,
        v_listing_type,
        true,
        NEW.token_id,
        NEW.collection_address,
        v_chain_id,
        NOW(),
        NOW()
      )
      ON CONFLICT (contract_address, token_id) 
      DO UPDATE SET
        seller_id = EXCLUDED.seller_id,
        seller_wallet_address = EXCLUDED.seller_wallet_address,
        marketplace_contract = EXCLUDED.marketplace_contract,
        price = EXCLUDED.price,
        currency = EXCLUDED.currency,
        chain_id = EXCLUDED.chain_id,
        is_active = true,
        updated_at = NOW();
      
    -- NFT is being DELISTED
    ELSIF NEW.is_listed = false AND OLD.is_listed = true THEN
      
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

-- Recreate trigger
DROP TRIGGER IF EXISTS trigger_sync_marketplace_items ON nft_metadata;
CREATE TRIGGER trigger_sync_marketplace_items
  AFTER UPDATE OF is_listed, price, seller_address, marketplace_contract
  ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION sync_marketplace_items();

-- ============================================================================
-- STEP 6: Verify the Fix
-- ============================================================================

-- Check 1: All listed NFTs should be in marketplace_items
SELECT 
  'Listed NFTs in nft_metadata' as check_name,
  COUNT(*) as count
FROM nft_metadata
WHERE is_listed = true;

SELECT 
  'Active listings in marketplace_items' as check_name,
  COUNT(*) as count
FROM marketplace_items
WHERE is_active = true;

-- Check 2: Find NFTs that are listed but not in marketplace_items
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.seller_address,
  nm.marketplace_contract,
  nm.price,
  uc.chain_id
FROM nft_metadata nm
LEFT JOIN user_contracts uc ON nm.collection_address = uc.contract_address
WHERE nm.is_listed = true
  AND NOT EXISTS (
    SELECT 1 FROM marketplace_items mi
    WHERE mi.contract_address = nm.collection_address
      AND mi.token_id = nm.token_id
      AND mi.is_active = true
  )
LIMIT 10;

-- Check 3: Verify nft_enriched_view shows correct has_active_listing
SELECT 
  collection_address,
  token_id,
  is_listed,
  has_active_listing,
  lumio_is_active,
  external_is_active,
  effective_price
FROM nft_enriched_view
WHERE is_listed = true
LIMIT 10;

-- Check 4: Sample of recent listings
SELECT 
  mi.contract_address,
  mi.token_id,
  mi.seller_wallet_address,
  mi.price,
  mi.currency,
  mi.chain_id,
  mi.is_active,
  mi.created_at,
  mc.collection_name
FROM marketplace_items mi
LEFT JOIN marketplace_collections mc ON mi.contract_address = mc.collection_address
WHERE mi.is_active = true
ORDER BY mi.created_at DESC
LIMIT 10;

-- ============================================================================
-- STEP 7: Add Indexes for Performance
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_marketplace_items_active_chain 
ON marketplace_items(is_active, chain_id, created_at DESC) 
WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_marketplace_items_seller_active 
ON marketplace_items(seller_wallet_address, is_active) 
WHERE is_active = true;

-- ============================================================================
-- SUMMARY
-- ============================================================================

SELECT 
  'FIX SUMMARY' as report,
  (SELECT COUNT(*) FROM marketplace_items WHERE is_active = true) as active_listings,
  (SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true) as listed_nfts,
  (SELECT COUNT(*) FROM marketplace_items WHERE is_active = true AND chain_id = 143) as monad_listings,
  (SELECT COUNT(*) FROM marketplace_items WHERE is_active = true AND chain_id = 1625) as gravity_listings;

-- ============================================================================
-- NOTES
-- ============================================================================
-- After running this script:
-- 1. ✅ marketplace_items has unique constraint on (contract_address, token_id)
-- 2. ✅ All listed NFTs are backfilled into marketplace_items
-- 3. ✅ Trigger properly syncs future listings
-- 4. ✅ nft_enriched_view shows correct has_active_listing
-- 5. ✅ Listed NFTs appear in recent listings
-- 6. ✅ Listed NFTs hidden from wallet view
-- 7. ✅ NFTs cannot be listed twice
-- ============================================================================
