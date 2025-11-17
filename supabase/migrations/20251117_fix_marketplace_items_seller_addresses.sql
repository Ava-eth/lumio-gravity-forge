-- ============================================================================
-- FIX MARKETPLACE_ITEMS SELLER_WALLET_ADDRESS
-- ============================================================================
-- Problem: marketplace_items.seller_wallet_address contains marketplace contract
-- addresses instead of the actual seller wallet addresses.
--
-- Root Cause: sync_marketplace_items() trigger was inserting NEW.owner_address
-- (marketplace contract) instead of v_seller_wallet (actual seller).
--
-- Solution:
-- 1. Fix existing marketplace_items by getting seller from nft_metadata.seller_address
-- 2. Remove any marketplace_items where seller is contract address
-- 3. The trigger has been fixed in 20251103_sync_marketplace_items.sql
-- ============================================================================

DO $$
DECLARE
  rows_updated INTEGER;
  rows_deleted INTEGER;
  marketplace_contracts TEXT[] := ARRAY[
    '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473', -- Current Lumio Marketplace
    '0x8aa4264b11ddceb272de50ce5792d3b299845184'  -- TheOpenMarket (old)
  ];
BEGIN
  RAISE NOTICE 'Fixing marketplace_items.seller_wallet_address...';
  
  -- ============================================================================
  -- STEP 1: Update marketplace_items with correct seller from nft_metadata
  -- ============================================================================
  
  -- For active listings, get the seller from nft_metadata.seller_address
  UPDATE marketplace_items mi
  SET seller_wallet_address = nm.seller_address
  FROM nft_metadata nm
  WHERE LOWER(mi.contract_address) = LOWER(nm.collection_address)
    AND mi.token_id = nm.token_id
    AND mi.is_active = true
    AND nm.seller_address IS NOT NULL
    AND LOWER(mi.seller_wallet_address) = ANY(marketplace_contracts);
  
  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RAISE NOTICE 'Updated % marketplace_items with correct seller from nft_metadata.seller_address', rows_updated;
  
  -- ============================================================================
  -- STEP 2: For items without seller_address in nft_metadata, try to infer
  -- ============================================================================
  
  -- Try to get seller from activities table (most recent list activity)
  UPDATE marketplace_items mi
  SET seller_wallet_address = a.seller_address
  FROM (
    SELECT DISTINCT ON (collection_address, token_id)
      collection_address,
      token_id,
      seller_address
    FROM activities
    WHERE activity_type = 'list'
      AND seller_address IS NOT NULL
      AND seller_address NOT LIKE '0x00000000%'
      AND LOWER(seller_address) NOT IN (
        '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
        '0x8aa4264b11ddceb272de50ce5792d3b299845184'
      )
    ORDER BY collection_address, token_id, created_at DESC
  ) a
  WHERE LOWER(mi.contract_address) = LOWER(a.collection_address)
    AND mi.token_id = a.token_id
    AND mi.is_active = true
    AND LOWER(mi.seller_wallet_address) = ANY(marketplace_contracts);
  
  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RAISE NOTICE 'Updated % marketplace_items with seller from activities (list events)', rows_updated;
  
  -- ============================================================================
  -- STEP 3: Delete marketplace_items that still have contract as seller
  -- ============================================================================
  
  -- If we still can't find the real seller, delete the listing
  -- (it's corrupt data and will be recreated properly when re-listed)
  DELETE FROM marketplace_items
  WHERE LOWER(seller_wallet_address) = ANY(marketplace_contracts)
    AND is_active = true;
  
  GET DIAGNOSTICS rows_deleted = ROW_COUNT;
  RAISE NOTICE 'Deleted % marketplace_items with unrecoverable contract addresses', rows_deleted;
  
  -- ============================================================================
  -- STEP 4: Update seller_id to match seller_wallet_address
  -- ============================================================================
  
  UPDATE marketplace_items mi
  SET seller_id = u.id
  FROM users u
  WHERE LOWER(mi.seller_wallet_address) = LOWER(u.wallet_address)
    AND mi.seller_id IS NULL
    AND mi.is_active = true;
  
  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RAISE NOTICE 'Updated % marketplace_items.seller_id to match seller_wallet_address', rows_updated;
  
  -- ============================================================================
  -- STEP 5: Clean up nft_metadata.seller_address for inactive listings
  -- ============================================================================
  
  -- Clear seller_address for NFTs that are no longer listed
  UPDATE nft_metadata nm
  SET seller_address = NULL
  WHERE nm.is_listed = false
    AND nm.seller_address IS NOT NULL;
  
  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RAISE NOTICE 'Cleared seller_address for % unlisted NFTs in nft_metadata', rows_updated;
  
  RAISE NOTICE '✅ Marketplace items seller addresses fixed!';
  RAISE NOTICE 'All active listings now have real seller wallet addresses, not contract addresses.';
END $$;

-- ============================================================================
-- VERIFICATION QUERY (for testing)
-- ============================================================================
-- Run this to verify no marketplace contracts remain as sellers:
--
-- SELECT 
--   contract_address,
--   token_id,
--   seller_wallet_address,
--   price,
--   is_active
-- FROM marketplace_items
-- WHERE LOWER(seller_wallet_address) IN (
--   '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
--   '0x8aa4264b11ddceb272de50ce5792d3b299845184'
-- )
-- AND is_active = true;
-- 
-- Should return 0 rows!
