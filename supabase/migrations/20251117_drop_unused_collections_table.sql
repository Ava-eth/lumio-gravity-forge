-- ============================================================================
-- DROP UNUSED COLLECTIONS TABLE
-- ============================================================================
-- Problem: The 'collections' table is empty and never used
-- Reality: All collection data is in 'user_contracts' table
-- Solution: Remove the unused table and clean up dependencies
-- ============================================================================

DO $$
DECLARE
  collections_count INTEGER;
  nft_references INTEGER;
BEGIN
  -- Check if collections table has any data
  SELECT COUNT(*) INTO collections_count FROM collections;
  
  -- Check if nfts table references it
  SELECT COUNT(*) INTO nft_references 
  FROM nfts 
  WHERE collection_id IS NOT NULL;
  
  RAISE NOTICE 'Collections table rows: %', collections_count;
  RAISE NOTICE 'NFTs referencing collection_id: %', nft_references;
  
  IF collections_count > 0 THEN
    RAISE EXCEPTION 'Collections table is not empty! Contains % rows. Review before dropping.', collections_count;
  END IF;
  
  IF nft_references > 0 THEN
    RAISE WARNING 'Found % NFTs with collection_id set - removing foreign key constraint', nft_references;
  END IF;
END $$;

-- ============================================================================
-- Remove foreign key constraint from nfts table
-- ============================================================================

ALTER TABLE IF EXISTS public.nfts DROP CONSTRAINT IF EXISTS nfts_collection_id_fkey;

-- Set collection_id to NULL for any NFTs that reference it
UPDATE nfts SET collection_id = NULL WHERE collection_id IS NOT NULL;

-- Drop the collection_id column entirely (it's not used)
ALTER TABLE IF EXISTS public.nfts DROP COLUMN IF EXISTS collection_id;

-- ============================================================================
-- Drop RLS policies
-- ============================================================================

DROP POLICY IF EXISTS "Collections are viewable by everyone" ON public.collections;
DROP POLICY IF EXISTS "Users can create collections" ON public.collections;
DROP POLICY IF EXISTS "Users can update their own collections" ON public.collections;

-- ============================================================================
-- Drop triggers
-- ============================================================================

DROP TRIGGER IF EXISTS update_collections_updated_at ON public.collections;

-- ============================================================================
-- Drop collection_views table if it references collections
-- ============================================================================

DROP TABLE IF EXISTS public.collection_views CASCADE;

-- ============================================================================
-- Drop the collections table
-- ============================================================================

DROP TABLE IF EXISTS public.collections CASCADE;

-- ============================================================================
-- Verification
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE '✓ Dropped unused collections table and cleaned up dependencies';
  RAISE NOTICE '✓ user_contracts table remains as the source of truth for NFT collections';
END $$;
