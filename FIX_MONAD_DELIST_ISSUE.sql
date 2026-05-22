-- ============================================================================
-- FIX: Monad Listings - Delist Capabilities & Profile Display Issues
-- ============================================================================
-- Problems:
-- 1. Listed Monad NFTs still appear in profile wallet view (should be hidden)
-- 2. Listed Monad NFTs don't appear in "Listed" tab with delist button
-- 3. Delist button not visible/working for Monad NFTs
--
-- Root Cause:
-- - nft_enriched_view.has_active_listing depends on marketplace_items.is_active
-- - If marketplace_items is missing or has wrong data, the flag is false
-- - Profile filters by has_active_listing, so NFTs appear in wrong tab
-- ============================================================================

-- ============================================================================
-- STEP 1: Verify Current State of Monad Listings
-- ============================================================================

-- Check 1: Are there any active Monad listings in marketplace_items?
SELECT 
  'marketplace_items' as source,
  COUNT(*) as total_monad_listings,
  COUNT(CASE WHEN is_active = true THEN 1 END) as active_listings,
  COUNT(CASE WHEN chain_id = 143 THEN 1 END) as correct_chain_id
FROM marketplace_items mi
WHERE EXISTS (
  SELECT 1 FROM user_contracts uc 
  WHERE uc.contract_address = mi.contract_address 
  AND uc.chain_id = 143
);

-- Check 2: Are there Monad NFTs with owner = marketplace but not marked as listed?
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.owner_address,
  nm.is_listed,
  nm.marketplace_contract,
  nm.seller_address,
  uc.chain_id,
  mi.is_active as marketplace_active,
  mi.price as marketplace_price
FROM nft_metadata nm
JOIN user_contracts uc ON nm.collection_address = uc.contract_address
LEFT JOIN marketplace_items mi 
  ON nm.collection_address = mi.contract_address 
  AND nm.token_id = mi.token_id
WHERE uc.chain_id = 143
  AND nm.owner_address LIKE '0x%'
  AND LENGTH(nm.owner_address) = 42
  AND nm.owner_address != nm.seller_address
ORDER BY nm.updated_at DESC
LIMIT 20;

-- Check 3: Check nft_enriched_view for Monad NFTs
SELECT 
  collection_address,
  token_id,
  owner_address,
  is_listed,
  has_active_listing,
  marketplace_is_active,
  lumio_is_active,
  external_is_active,
  effective_price
FROM nft_enriched_view
WHERE collection_address IN (
  SELECT contract_address FROM user_contracts WHERE chain_id = 143
)
ORDER BY updated_at DESC
LIMIT 20;

-- ============================================================================
-- STEP 2: Fix marketplace_items for Monad NFTs
-- ============================================================================

-- Find Monad NFTs that are owned by marketplace contract but not in marketplace_items
INSERT INTO marketplace_items (
  contract_address,
  token_id,
  seller_wallet_address,
  price,
  currency,
  listing_type,
  is_active,
  chain_id,
  marketplace_contract,
  created_at,
  updated_at
)
SELECT DISTINCT
  nm.collection_address,
  nm.token_id,
  nm.seller_address,
  COALESCE(nm.price, 0),
  'MON',
  'fixed_price',
  true,
  143,
  nm.marketplace_contract,
  nm.updated_at,
  NOW()
FROM nft_metadata nm
JOIN user_contracts uc ON nm.collection_address = uc.contract_address
WHERE uc.chain_id = 143
  AND nm.marketplace_contract IS NOT NULL
  AND nm.seller_address IS NOT NULL
  AND nm.seller_address != '0x0000000000000000000000000000000000000000'
  AND NOT EXISTS (
    SELECT 1 FROM marketplace_items mi
    WHERE mi.contract_address = nm.collection_address
      AND mi.token_id = nm.token_id
      AND mi.is_active = true
  )
ON CONFLICT (contract_address, token_id) 
DO UPDATE SET
  is_active = true,
  chain_id = 143,
  currency = 'MON',
  marketplace_contract = EXCLUDED.marketplace_contract,
  seller_wallet_address = EXCLUDED.seller_wallet_address,
  price = EXCLUDED.price,
  updated_at = NOW();

-- ============================================================================
-- STEP 3: Fix nft_metadata for listed Monad NFTs
-- ============================================================================

-- Ensure all Monad NFTs in marketplace_items have correct metadata flags
UPDATE nft_metadata nm
SET 
  is_listed = true,
  last_synced_at = NOW()
FROM marketplace_items mi
JOIN user_contracts uc ON mi.contract_address = uc.contract_address
WHERE nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
  AND uc.chain_id = 143
  AND mi.is_active = true
  AND nm.is_listed = false;

-- ============================================================================
-- STEP 4: Clean up stale listings (delisted but still marked active)
-- ============================================================================

-- Find NFTs that are back with original owner but still marked as listed
UPDATE nft_metadata nm
SET 
  is_listed = false,
  marketplace_contract = NULL,
  price = NULL,
  last_synced_at = NOW()
FROM user_contracts uc
WHERE nm.collection_address = uc.contract_address
  AND uc.chain_id = 143
  AND nm.is_listed = true
  AND nm.owner_address != nm.marketplace_contract
  AND nm.owner_address = nm.seller_address;

-- Deactivate corresponding marketplace_items
UPDATE marketplace_items mi
SET 
  is_active = false,
  updated_at = NOW()
FROM user_contracts uc
WHERE mi.contract_address = uc.contract_address
  AND uc.chain_id = 143
  AND mi.is_active = true
  AND NOT EXISTS (
    SELECT 1 FROM nft_metadata nm
    WHERE nm.collection_address = mi.contract_address
      AND nm.token_id = mi.token_id
      AND nm.is_listed = true
      AND nm.marketplace_contract IS NOT NULL
  );

-- ============================================================================
-- STEP 5: Verify the Fix
-- ============================================================================

-- Check 1: All active Monad listings should have correct data
SELECT 
  'Active Monad Listings' as check_name,
  COUNT(*) as count,
  COUNT(CASE WHEN chain_id = 143 THEN 1 END) as correct_chain_id,
  COUNT(CASE WHEN currency = 'MON' THEN 1 END) as correct_currency
FROM marketplace_items
WHERE is_active = true
  AND contract_address IN (
    SELECT contract_address FROM user_contracts WHERE chain_id = 143
  );

-- Check 2: nft_enriched_view should show correct has_active_listing
SELECT 
  'NFT Enriched View' as check_name,
  COUNT(*) as total_monad_nfts,
  COUNT(CASE WHEN has_active_listing = true THEN 1 END) as marked_as_listed,
  COUNT(CASE WHEN is_listed = true THEN 1 END) as metadata_is_listed
FROM nft_enriched_view
WHERE collection_address IN (
  SELECT contract_address FROM user_contracts WHERE chain_id = 143
);

-- Check 3: Sample of Monad listings with full details
SELECT 
  nev.collection_address,
  nev.token_id,
  nev.owner_address,
  nev.is_listed,
  nev.has_active_listing,
  nev.effective_price,
  nev.lumio_is_active,
  nev.external_is_active,
  mi.seller_wallet_address,
  mi.chain_id,
  mi.currency
FROM nft_enriched_view nev
LEFT JOIN marketplace_items mi
  ON nev.collection_address = mi.contract_address
  AND nev.token_id = mi.token_id
  AND mi.is_active = true
WHERE nev.collection_address IN (
  SELECT contract_address FROM user_contracts WHERE chain_id = 143
)
ORDER BY nev.updated_at DESC
LIMIT 10;

-- ============================================================================
-- STEP 6: Add Index for Performance
-- ============================================================================

-- Index for fast filtering by chain_id and is_active
CREATE INDEX IF NOT EXISTS idx_marketplace_items_chain_active 
ON marketplace_items(chain_id, is_active) 
WHERE is_active = true;

-- Index for fast joins with nft_metadata
CREATE INDEX IF NOT EXISTS idx_nft_metadata_collection_token 
ON nft_metadata(collection_address, token_id);

-- ============================================================================
-- SUMMARY
-- ============================================================================

SELECT 
  'MONAD LISTINGS FIX SUMMARY' as report,
  (SELECT COUNT(*) FROM marketplace_items WHERE chain_id = 143 AND is_active = true) as active_monad_listings,
  (SELECT COUNT(*) FROM nft_enriched_view WHERE collection_address IN (SELECT contract_address FROM user_contracts WHERE chain_id = 143) AND has_active_listing = true) as nfts_marked_as_listed,
  (SELECT COUNT(*) FROM nft_metadata nm JOIN user_contracts uc ON nm.collection_address = uc.contract_address WHERE uc.chain_id = 143 AND nm.is_listed = true) as metadata_marked_as_listed;

-- ============================================================================
-- NOTES
-- ============================================================================
-- After running this script:
-- 1. ✅ All Monad listings will be in marketplace_items with is_active = true
-- 2. ✅ All listed Monad NFTs will have is_listed = true in nft_metadata
-- 3. ✅ nft_enriched_view will correctly show has_active_listing = true
-- 4. ✅ Profile wallet view will filter out listed NFTs (has_active_listing = true)
-- 5. ✅ Profile "Listed" tab will show all listed NFTs with delist button
-- 6. ✅ Delist functionality will work correctly for Monad NFTs
--
-- Frontend changes still needed:
-- - Make delist button more visible (not just hover)
-- - Add permanent delist button in list view
-- ============================================================================
