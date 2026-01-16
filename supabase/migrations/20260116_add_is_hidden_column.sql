-- Migration: Add is_hidden column to marketplace_collections
-- Purpose: Distinguish between "not yet verified" (is_verified=false) and "explicitly banned" (is_hidden=true)
-- Only hide collections where is_hidden=true, not all unverified ones

-- Add is_hidden column to marketplace_collections (defaults to false)
ALTER TABLE marketplace_collections
ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT false;

-- Add comment explaining the column
COMMENT ON COLUMN marketplace_collections.is_hidden IS 'When true, this collection is explicitly hidden from marketplace. Set by admin when unverifying a collection. Different from is_verified which just means not reviewed yet.';

-- Create index for faster filtering
CREATE INDEX IF NOT EXISTS idx_marketplace_collections_is_hidden 
ON marketplace_collections(is_hidden) WHERE is_hidden = true;

-- Update sync function to also sync is_hidden status
CREATE OR REPLACE FUNCTION sync_collection_hidden_status(
  p_collection_address TEXT,
  p_is_hidden BOOLEAN
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Update marketplace_collections
  UPDATE marketplace_collections
  SET 
    is_hidden = p_is_hidden,
    updated_at = now()
  WHERE collection_address = lower(p_collection_address);
  
  -- Log the change
  RAISE NOTICE 'Updated is_hidden=% for collection %', p_is_hidden, p_collection_address;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION sync_collection_hidden_status(TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION sync_collection_hidden_status(TEXT, BOOLEAN) TO anon;
