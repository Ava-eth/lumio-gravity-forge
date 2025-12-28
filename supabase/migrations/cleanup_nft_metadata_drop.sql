-- DANGER ZONE: Final cleanup to DROP nft_metadata table and nft_enriched_view
-- Date: 2025-12-28
--
-- ONLY RUN THIS after confirming:
-- 1. All UI pages show NFT metadata correctly from Gravity API
-- 2. Marketplace listings display properly
-- 3. Profile page shows correct NFT data
-- 4. No console errors related to nft_metadata
--
-- This cannot be undone!

-- Step 1: Drop the deprecated view
DROP VIEW IF EXISTS nft_enriched_view CASCADE;

-- Step 2: Drop the deprecated table (82k+ rows)
-- WARNING: This permanently deletes all data
DROP TABLE IF EXISTS nft_metadata CASCADE;

-- Step 3: Log cleanup
DO $$
BEGIN
  RAISE NOTICE '⚠️ CLEANUP COMPLETE: nft_metadata table and nft_enriched_view have been DROPPED';
  RAISE NOTICE 'All NFT metadata is now sourced from Gravity Explorer API';
END $$;
