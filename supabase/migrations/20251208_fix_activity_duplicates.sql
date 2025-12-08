-- ============================================================================
-- Fix Activity Duplicates
-- ============================================================================
-- The current unique index includes created_at which defeats duplicate prevention
-- because activities inserted milliseconds apart are considered different.
-- 
-- This migration:
-- 1. Creates a proper unique index WITHOUT created_at
-- 2. Creates a function to clean up existing duplicates
-- 3. Runs the cleanup
-- ============================================================================

-- Drop the old index that included created_at
DROP INDEX IF EXISTS idx_activities_unique_tx;

-- Create a proper unique index for blockchain activities
-- This prevents duplicate activities for the same transaction + type + user
CREATE UNIQUE INDEX IF NOT EXISTS idx_activities_unique_blockchain_tx 
ON activities(
  transaction_hash, 
  activity_type, 
  user_id
)
WHERE transaction_hash IS NOT NULL;

COMMENT ON INDEX idx_activities_unique_blockchain_tx IS 
'Prevents duplicate blockchain activity records - same tx/type/user cannot exist twice';

-- Create a unique index for non-blockchain activities (like follow/unfollow)
-- These use from_address + to_address + type as the uniqueness key
CREATE UNIQUE INDEX IF NOT EXISTS idx_activities_unique_non_blockchain
ON activities(
  activity_type,
  user_id,
  COALESCE(from_address, ''),
  COALESCE(to_address, ''),
  COALESCE(collection_address, ''),
  COALESCE(token_id, -1)
)
WHERE transaction_hash IS NULL AND activity_type IN ('follow', 'followed', 'like');

-- ============================================================================
-- Cleanup Function for Existing Duplicates
-- ============================================================================
CREATE OR REPLACE FUNCTION cleanup_duplicate_activities()
RETURNS TABLE(
  activity_type TEXT,
  duplicates_removed BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH duplicates AS (
    -- Find duplicates: same tx_hash, activity_type, user_id
    SELECT 
      a.id,
      a.activity_type as atype,
      ROW_NUMBER() OVER (
        PARTITION BY a.transaction_hash, a.activity_type, a.user_id 
        ORDER BY 
          -- Keep the one with most data (non-null collection_address preferred)
          CASE WHEN a.collection_address IS NOT NULL THEN 0 ELSE 1 END,
          a.created_at ASC
      ) as rn
    FROM activities a
    WHERE a.transaction_hash IS NOT NULL
  ),
  deleted AS (
    DELETE FROM activities
    WHERE id IN (
      SELECT id FROM duplicates WHERE rn > 1
    )
    RETURNING activity_type
  )
  SELECT 
    deleted.activity_type::TEXT,
    COUNT(*)::BIGINT as duplicates_removed
  FROM deleted
  GROUP BY deleted.activity_type;
END;
$$;

COMMENT ON FUNCTION cleanup_duplicate_activities() IS 
'Removes duplicate activities, keeping the one with most complete data';

-- Run the cleanup
SELECT * FROM cleanup_duplicate_activities();

-- Log the results
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN SELECT * FROM cleanup_duplicate_activities() LOOP
    RAISE NOTICE 'Cleaned up % duplicate % activities', rec.duplicates_removed, rec.activity_type;
  END LOOP;
END $$;
