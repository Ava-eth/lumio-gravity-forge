-- ============================================================================
-- EMERGENCY FIX: NFTs Listed On-Chain But Not Synced to Database
-- ============================================================================
-- SITUATION:
-- - 2 NFTs are in marketplace contract (listed on-chain)
-- - But they still show in profile as "not listed"
-- - Delist buttons not active
-- - Database is out of sync with blockchain
--
-- RUN THIS IMMEDIATELY IN SUPABASE SQL EDITOR
-- ============================================================================

-- ============================================================================
-- STEP 1: DIAGNOSE - Find the problem NFTs
-- ============================================================================

-- Find NFTs owned by marketplace contract but not marked as listed
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.owner_address,
  nm.is_listed,
  nm.seller_address,
  nm.marketplace_contract,
  uc.chain_id,
  'PROBLEM: Owned by marketplace but is_listed = false' as issue
FROM nft_metadata nm
LEFT JOIN user_contracts uc ON nm.collection_address = uc.contract_address
WHERE nm.owner_address IN (
  '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc',  -- Monad Marketplace
  '0x8411e3218a175A75C0Ad1E142fF691d306f10821',  -- Monad Open Market
  '0x5b5B8c0e8F3E8E3E8E3E8E3E8E3E8E3E8E3E8E3E',  -- Gravity Marketplace (if different)
  '0x79Fd013D73a75b71334b6Fe810b2b54aA08F9F01'   -- Gravity Open Market (if different)
)
AND (nm.is_listed = false OR nm.is_listed IS NULL);

-- ============================================================================
-- STEP 2: ADD UNIQUE CONSTRAINT (if missing)
-- ============================================================================

-- Check if constraint exists
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'marketplace_items' 
    AND constraint_name = 'marketplace_items_contract_token_unique'
  ) THEN
    -- Make nft_id nullable first
    ALTER TABLE marketplace_items ALTER COLUMN nft_id DROP NOT NULL;
    
    -- Add unique constraint
    ALTER TABLE marketplace_items 
    ADD CONSTRAINT marketplace_items_contract_token_unique 
    UNIQUE (contract_address, token_id);
    
    RAISE NOTICE 'Added unique constraint';
  ELSE
    RAISE NOTICE 'Unique constraint already exists';
  END IF;
END $$;

-- ============================================================================
-- STEP 3: FIX nft_metadata - Mark NFTs as listed
-- ============================================================================

-- Update NFTs that are owned by marketplace contract
UPDATE nft_metadata nm
SET 
  is_listed = true,
  seller_address = CASE 
    -- Try to get seller from marketplace_items if it exists
    WHEN EXISTS (
      SELECT 1 FROM marketplace_items mi 
      WHERE mi.contract_address = nm.collection_address 
      AND mi.token_id = nm.token_id
    ) THEN (
      SELECT seller_wallet_address 
      FROM marketplace_items 
      WHERE contract_address = nm.collection_address 
      AND token_id = nm.token_id 
      LIMIT 1
    )
    -- Otherwise, this is the problem - we don't know the seller
    -- We'll need to check activities table
    WHEN EXISTS (
      SELECT 1 FROM activities a
      WHERE a.collection_address = nm.collection_address
      AND a.token_id = nm.token_id
      AND a.activity_type = 'list'
      ORDER BY a.created_at DESC
      LIMIT 1
    ) THEN (
      SELECT from_address
      FROM activities
      WHERE collection_address = nm.collection_address
      AND token_id = nm.token_id
      AND activity_type = 'list'
      ORDER BY created_at DESC
      LIMIT 1
    )
    ELSE nm.seller_address  -- Keep existing if we can't determine
  END,
  marketplace_contract = nm.owner_address,  -- The marketplace contract
  last_synced_at = NOW()
WHERE nm.owner_address IN (
  '0x1b7aa2f821f4f1b46e193c39c2c5d071e25eb5cc',  -- Monad Marketplace (lowercase)
  '0x8411e3218a175a75c0ad1e142ff691d306f10821',  -- Monad Open Market (lowercase)
  '0x5b5b8c0e8f3e8e3e8e3e8e3e8e3e8e3e8e3e8e3e',  -- Gravity Marketplace
  '0x79fd013d73a75b71334b6fe810b2b54aa08f9f01'   -- Gravity Open Market
)
AND (nm.is_listed = false OR nm.is_listed IS NULL);

-- Show what was updated
SELECT 
  collection_address,
  token_id,
  seller_address,
  marketplace_contract,
  is_listed,
  'FIXED: Now marked as listed' as status
FROM nft_metadata
WHERE owner_address IN (
  '0x1b7aa2f821f4f1b46e193c39c2c5d071e25eb5cc',
  '0x8411e3218a175a75c0ad1e142ff691d306f10821'
)
AND is_listed = true;

-- ============================================================================
-- STEP 4: SYNC to marketplace_items
-- ============================================================================

-- Insert into marketplace_items for all listed NFTs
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
  NULL as nft_id,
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
  COALESCE(nm.updated_at, NOW()) as created_at,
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
-- STEP 5: VERIFY THE FIX
-- ============================================================================

-- Check 1: NFTs should now be marked as listed
SELECT 
  'nft_metadata check' as check_name,
  COUNT(*) as listed_nfts
FROM nft_metadata
WHERE is_listed = true
  AND marketplace_contract IS NOT NULL;

-- Check 2: marketplace_items should have entries
SELECT 
  'marketplace_items check' as check_name,
  COUNT(*) as active_listings
FROM marketplace_items
WHERE is_active = true;

-- Check 3: nft_enriched_view should show has_active_listing = true
SELECT 
  'nft_enriched_view check' as check_name,
  COUNT(*) as nfts_with_active_listing
FROM nft_enriched_view
WHERE has_active_listing = true;

-- Check 4: Show the fixed NFTs
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.is_listed as nm_is_listed,
  nm.seller_address,
  nm.marketplace_contract,
  mi.is_active as mi_is_active,
  mi.seller_wallet_address as mi_seller,
  nev.has_active_listing,
  uc.chain_id,
  'SHOULD ALL BE TRUE' as expected
FROM nft_metadata nm
LEFT JOIN marketplace_items mi 
  ON nm.collection_address = mi.contract_address 
  AND nm.token_id = mi.token_id
LEFT JOIN nft_enriched_view nev
  ON nm.collection_address = nev.collection_address
  AND nm.token_id = nev.token_id
LEFT JOIN user_contracts uc
  ON nm.collection_address = uc.contract_address
WHERE nm.owner_address IN (
  '0x1b7aa2f821f4f1b46e193c39c2c5d071e25eb5cc',
  '0x8411e3218a175a75c0ad1e142ff691d306f10821'
);

-- ============================================================================
-- STEP 6: REFRESH FRONTEND CACHE
-- ============================================================================

-- After running this, tell the user to:
-- 1. Hard refresh browser (Ctrl+Shift+R)
-- 2. Go to Profile page
-- 3. Listed NFTs should now be in "Listed" tab
-- 4. Delist buttons should be active

-- ============================================================================
-- SUMMARY
-- ============================================================================

SELECT 
  'EMERGENCY FIX COMPLETE' as status,
  (SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true) as listed_in_metadata,
  (SELECT COUNT(*) FROM marketplace_items WHERE is_active = true) as active_in_marketplace,
  (SELECT COUNT(*) FROM nft_enriched_view WHERE has_active_listing = true) as has_active_listing_count,
  CASE 
    WHEN (SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true) = 
         (SELECT COUNT(*) FROM marketplace_items WHERE is_active = true)
    THEN '✅ SYNCED'
    ELSE '❌ STILL OUT OF SYNC'
  END as sync_status;

-- ============================================================================
-- TROUBLESHOOTING
-- ============================================================================

-- If seller_address is NULL after this fix, run this:
/*
UPDATE nft_metadata nm
SET seller_address = (
  SELECT from_address
  FROM activities
  WHERE collection_address = nm.collection_address
    AND token_id = nm.token_id
    AND activity_type = 'list'
  ORDER BY created_at DESC
  LIMIT 1
)
WHERE is_listed = true
  AND (seller_address IS NULL OR seller_address = '0x0000000000000000000000000000000000000000')
  AND EXISTS (
    SELECT 1 FROM activities
    WHERE collection_address = nm.collection_address
      AND token_id = nm.token_id
      AND activity_type = 'list'
  );
*/

-- If you need to manually set seller for specific NFTs:
/*
UPDATE nft_metadata
SET seller_address = 'YOUR_WALLET_ADDRESS'
WHERE collection_address = 'COLLECTION_ADDRESS'
  AND token_id = TOKEN_ID;
*/
