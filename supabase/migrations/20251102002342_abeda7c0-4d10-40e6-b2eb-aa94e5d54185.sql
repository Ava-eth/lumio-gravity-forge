-- Regenerate types by ensuring all spotlight columns exist
-- This will force the types to update

-- Verify all spotlight columns are in place
DO $$ 
BEGIN
  -- Check if all required columns exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_contracts' AND column_name = 'spotlight_type'
  ) THEN
    RAISE EXCEPTION 'Missing spotlight_type column - migration 20251101_spotlight_flexible_advertisements.sql may not have run';
  END IF;
END $$;

-- Add index for verified collections for faster querying
CREATE INDEX IF NOT EXISTS idx_user_contracts_is_verified 
  ON user_contracts(is_verified) WHERE is_verified = true;

-- Comment to document verified badge usage
COMMENT ON COLUMN user_contracts.is_verified IS 'Verified collection badge - shows trust/quality indicator across the platform';