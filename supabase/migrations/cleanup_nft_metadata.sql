-- NFT METADATA CLEANUP SCRIPT
-- Run this AFTER confirming Gravity API integration works
-- 
-- This script:
-- 1. Counts current records
-- 2. Deletes ALL nft_metadata records (Gravity API is now source of truth)
-- 3. Optionally drops the nft_enriched_view

-- Step 1: Check current counts
SELECT 'nft_metadata count' as table_name, COUNT(*) as row_count FROM nft_metadata
UNION ALL
SELECT 'marketplace_items active' as table_name, COUNT(*) FROM marketplace_items WHERE is_active = true
UNION ALL
SELECT 'external_marketplace_items active' as table_name, COUNT(*) FROM external_marketplace_items WHERE is_active = true;

-- Step 2: TRUNCATE nft_metadata (faster than DELETE for large tables)
-- WARNING: This will delete ALL 82k+ records!
-- TRUNCATE TABLE nft_metadata;

-- Alternative: DELETE all (slower but can be rolled back in transaction)
-- BEGIN;
-- DELETE FROM nft_metadata;
-- -- Check count is 0
-- SELECT COUNT(*) FROM nft_metadata;
-- -- If good, commit. Otherwise ROLLBACK;
-- COMMIT;

-- Step 3: Optionally drop the view (it's no longer needed)
-- DROP VIEW IF EXISTS nft_enriched_view;

-- Step 4: Verify marketplace_items still works
SELECT 
  contract_address,
  token_id,
  price,
  seller_wallet_address,
  is_active
FROM marketplace_items 
WHERE is_active = true 
LIMIT 10;

-- ============================================
-- PRODUCTION COMMANDS (run after testing):
-- ============================================

-- TRUNCATE TABLE nft_metadata;
-- DROP VIEW IF EXISTS nft_enriched_view;

-- Verify:
-- SELECT COUNT(*) FROM nft_metadata; -- Should be 0
