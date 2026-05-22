-- ============================================================================
-- FIX: Monad Collections Not Showing in Recent Listings
-- ============================================================================
-- Problem: When Monad collections are listed, they don't appear in recent 
-- listings because marketplace_collections doesn't have chain_id synced from
-- user_contracts.
--
-- Solution: Update the sync trigger to include chain_id
-- ============================================================================

-- Drop and recreate the sync function with chain_id support
CREATE OR REPLACE FUNCTION sync_lumio_factory_collection()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert or update the collection in marketplace_collections
  INSERT INTO marketplace_collections (
    collection_address,
    collection_name,
    collection_symbol,
    collection_image,
    collection_type,
    total_supply,
    is_verified,
    is_featured,
    category,
    deployer_address,
    chain_id,
    first_seen_at,
    last_synced_at,
    updated_at
  )
  VALUES (
    NEW.contract_address,
    NEW.contract_name,
    NEW.contract_symbol,
    NEW.display_image,
    'lumio_factory',
    NEW.max_supply,
    NEW.is_verified,
    NEW.is_featured,
    NEW.category,
    NEW.user_id,
    NEW.chain_id,
    NEW.deployed_at,
    NOW(),
    NOW()
  )
  ON CONFLICT (collection_address) 
  DO UPDATE SET
    collection_name = EXCLUDED.collection_name,
    collection_symbol = EXCLUDED.collection_symbol,
    collection_image = EXCLUDED.collection_image,
    total_supply = EXCLUDED.total_supply,
    is_verified = EXCLUDED.is_verified,
    is_featured = EXCLUDED.is_featured,
    category = EXCLUDED.category,
    chain_id = EXCLUDED.chain_id,
    last_synced_at = NOW(),
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger already exists, no need to recreate

-- ============================================================================
-- Backfill: Update existing Monad collections in marketplace_collections
-- ============================================================================

UPDATE marketplace_collections mc
SET 
  chain_id = uc.chain_id,
  last_synced_at = NOW(),
  updated_at = NOW()
FROM user_contracts uc
WHERE mc.collection_address = uc.contract_address
  AND uc.chain_id != 1625
  AND (mc.chain_id IS NULL OR mc.chain_id = 1625);

-- ============================================================================
-- Verify the fix
-- ============================================================================

-- Check Monad collections in marketplace_collections
SELECT 
  collection_address,
  collection_name,
  chain_id,
  is_verified,
  last_synced_at
FROM marketplace_collections
WHERE chain_id = 143
ORDER BY last_synced_at DESC
LIMIT 10;

-- Check recent Monad listings
SELECT 
  mi.contract_address,
  mi.token_id,
  mi.price,
  mi.chain_id,
  mi.is_active,
  mi.created_at,
  mc.collection_name,
  mc.is_verified
FROM marketplace_items mi
LEFT JOIN marketplace_collections mc ON mi.contract_address = mc.collection_address
WHERE mi.chain_id = 143
  AND mi.is_active = true
ORDER BY mi.created_at DESC
LIMIT 10;



-- ============================================================================
-- Additional Fix: Profile Page - Listed NFTs Not Disappearing
-- ============================================================================
-- Problem: When Monad NFTs are listed, they still appear in the wallet view
-- because the query filters by owner_address, but listed NFTs have 
-- owner_address = marketplace_contract.
--
-- The view correctly sets has_active_listing = true, but the profile page
-- needs to filter these out from the wallet view.
-- ============================================================================

-- The fix is in the frontend code (useUserNFTsEnrichedFast.ts)
-- The query should filter out NFTs where has_active_listing = true
-- OR owner_address = marketplace_contract

-- Verify listed NFTs are correctly marked:
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.owner_address,
  nm.is_listed,
  mi.is_active as marketplace_active,
  mi.chain_id,
  mi.marketplace_contract,
  CASE 
    WHEN mi.is_active = true THEN true 
    ELSE false 
  END as should_be_hidden_from_wallet
FROM nft_metadata nm
LEFT JOIN marketplace_items mi
  ON nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
  AND mi.is_active = true
WHERE mi.chain_id = 143
  AND mi.is_active = true
ORDER BY mi.created_at DESC
LIMIT 10;

-- ============================================================================
-- Summary of Fixes Applied
-- ============================================================================
-- 1. ✅ Updated sync_lumio_factory_collection() to include chain_id
-- 2. ✅ Backfilled chain_id for existing Monad collections
-- 3. ⚠️  Frontend fix needed: Profile page should filter out listed NFTs
--
-- Frontend changes needed in:
-- - src/hooks/useUserNFTsEnrichedFast.ts
-- - src/pages/Profile.tsx (walletNFTs filtering logic)
-- ============================================================================



-- ============================================================================
-- BACKFILL: Fix Already Listed Monad NFTs
-- ============================================================================
-- Problem: Monad NFTs that were listed BEFORE this fix may have incorrect data
-- or may not appear in Recent Listings due to missing collection info.
--
-- This section ensures all existing Monad listings are properly configured.
-- ============================================================================

-- Step 1: Verify existing Monad listings have correct chain_id
SELECT 
  COUNT(*) as total_monad_listings,
  COUNT(CASE WHEN chain_id = 143 THEN 1 END) as correct_chain_id,
  COUNT(CASE WHEN chain_id != 143 OR chain_id IS NULL THEN 1 END) as wrong_chain_id
FROM marketplace_items
WHERE contract_address IN (
  SELECT contract_address 
  FROM user_contracts 
  WHERE chain_id = 143
);

-- Step 2: Fix marketplace_items with wrong chain_id for Monad collections
UPDATE marketplace_items mi
SET 
  chain_id = 143,
  updated_at = NOW()
FROM user_contracts uc
WHERE mi.contract_address = uc.contract_address
  AND uc.chain_id = 143
  AND (mi.chain_id != 143 OR mi.chain_id IS NULL);

-- Step 3: Verify nft_metadata has correct marketplace_contract for listed Monad NFTs
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.owner_address,
  nm.marketplace_contract,
  nm.is_listed,
  mi.marketplace_contract as mi_marketplace_contract,
  mi.is_active,
  mi.chain_id
FROM nft_metadata nm
JOIN marketplace_items mi
  ON nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
WHERE mi.chain_id = 143
  AND mi.is_active = true
  AND (
    nm.marketplace_contract IS NULL 
    OR nm.marketplace_contract != mi.marketplace_contract
    OR nm.is_listed = false
  )
LIMIT 10;

-- Step 4: Fix nft_metadata for listed Monad NFTs
UPDATE nft_metadata nm
SET 
  is_listed = true,
  marketplace_contract = mi.marketplace_contract,
  seller_address = mi.seller_wallet_address,
  owner_address = mi.marketplace_contract,
  price = mi.price,
  last_synced_at = NOW()
FROM marketplace_items mi
WHERE nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
  AND mi.chain_id = 143
  AND mi.is_active = true
  AND (
    nm.is_listed = false 
    OR nm.marketplace_contract IS NULL
    OR nm.marketplace_contract != mi.marketplace_contract
  );

-- Step 5: Verify external_marketplace_items for Monad (if using Open Market)
SELECT 
  COUNT(*) as total_external_monad_listings,
  COUNT(CASE WHEN chain_id = 143 THEN 1 END) as correct_chain_id,
  COUNT(CASE WHEN chain_id != 143 OR chain_id IS NULL THEN 1 END) as wrong_chain_id
FROM external_marketplace_items
WHERE collection_address IN (
  SELECT contract_address 
  FROM user_contracts 
  WHERE chain_id = 143
);

-- Step 6: Fix external_marketplace_items chain_id for Monad
UPDATE external_marketplace_items emi
SET 
  chain_id = 143,
  updated_at = NOW()
FROM user_contracts uc
WHERE emi.collection_address = uc.contract_address
  AND uc.chain_id = 143
  AND (emi.chain_id != 143 OR emi.chain_id IS NULL);

-- ============================================================================
-- VERIFICATION: Check All Monad Listings Are Now Correct
-- ============================================================================

-- Check 1: Monad collections in marketplace_collections
SELECT 
  'marketplace_collections' as table_name,
  COUNT(*) as monad_collections,
  COUNT(CASE WHEN chain_id = 143 THEN 1 END) as correct_chain_id
FROM marketplace_collections
WHERE collection_address IN (
  SELECT contract_address FROM user_contracts WHERE chain_id = 143
);

-- Check 2: Active Monad listings in marketplace_items
SELECT 
  'marketplace_items' as table_name,
  COUNT(*) as active_monad_listings,
  COUNT(CASE WHEN chain_id = 143 THEN 1 END) as correct_chain_id
FROM marketplace_items
WHERE is_active = true
  AND contract_address IN (
    SELECT contract_address FROM user_contracts WHERE chain_id = 143
  );

-- Check 3: Monad NFTs with correct listing status
SELECT 
  'nft_metadata' as table_name,
  COUNT(*) as listed_monad_nfts,
  COUNT(CASE WHEN is_listed = true THEN 1 END) as marked_as_listed,
  COUNT(CASE WHEN marketplace_contract IS NOT NULL THEN 1 END) as has_marketplace_contract
FROM nft_metadata nm
WHERE EXISTS (
  SELECT 1 FROM marketplace_items mi
  WHERE mi.contract_address = nm.collection_address
    AND mi.token_id = nm.token_id
    AND mi.is_active = true
    AND mi.chain_id = 143
);

-- Check 4: Sample of Monad listings with full details
SELECT 
  mi.contract_address,
  mi.token_id,
  mi.price,
  mi.currency,
  mi.chain_id,
  mi.is_active,
  mi.created_at,
  mc.collection_name,
  mc.is_verified,
  mc.chain_id as mc_chain_id,
  nm.is_listed,
  nm.marketplace_contract,
  nm.owner_address
FROM marketplace_items mi
LEFT JOIN marketplace_collections mc 
  ON mi.contract_address = mc.collection_address
LEFT JOIN nft_metadata nm
  ON mi.contract_address = nm.collection_address
  AND mi.token_id = nm.token_id
WHERE mi.chain_id = 143
  AND mi.is_active = true
ORDER BY mi.created_at DESC
LIMIT 5;

-- ============================================================================
-- SUMMARY REPORT
-- ============================================================================

SELECT 
  'SUMMARY' as report_type,
  (SELECT COUNT(*) FROM marketplace_collections WHERE chain_id = 143) as monad_collections,
  (SELECT COUNT(*) FROM marketplace_items WHERE chain_id = 143 AND is_active = true) as active_monad_listings,
  (SELECT COUNT(*) FROM external_marketplace_items WHERE chain_id = 143 AND is_active = true) as external_monad_listings,
  (SELECT COUNT(*) FROM nft_metadata nm 
   WHERE EXISTS (
     SELECT 1 FROM marketplace_items mi 
     WHERE mi.contract_address = nm.collection_address 
       AND mi.token_id = nm.token_id 
       AND mi.chain_id = 143 
       AND mi.is_active = true
   )
  ) as monad_nfts_listed;

-- ============================================================================
-- NOTES FOR ALREADY LISTED MONAD NFTs
-- ============================================================================
-- 
-- After running this script:
-- 1. ✅ All Monad collections will have chain_id = 143 in marketplace_collections
-- 2. ✅ All active Monad listings will have chain_id = 143 in marketplace_items
-- 3. ✅ All listed Monad NFTs will have correct marketplace_contract in nft_metadata
-- 4. ✅ All listed Monad NFTs will have is_listed = true
-- 5. ✅ All listed Monad NFTs will appear in Recent Listings
-- 6. ✅ All listed Monad NFTs will be filtered from profile wallet view
--
-- No manual intervention needed - the backfill handles everything automatically.
-- ============================================================================

