-- Check and fix activities with missing collection_address

-- First, let's see if there are any activities with NULL collection_address
DO $$
DECLARE
  null_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO null_count
  FROM activities
  WHERE activity_type IN ('sale', 'purchase', 'list', 'delist', 'mint')
    AND collection_address IS NULL;
  
  IF null_count > 0 THEN
    RAISE NOTICE 'Found % activities with NULL collection_address that need attention', null_count;
  ELSE
    RAISE NOTICE 'All sale/purchase activities have collection_address populated';
  END IF;
END $$;

-- Add a database-level check to ensure collection_address is always provided for marketplace activities
-- This creates a validation trigger instead of a CHECK constraint (which must be immutable)
CREATE OR REPLACE FUNCTION validate_activity_collection_address()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- For marketplace-related activities, collection_address is required
  IF NEW.activity_type IN ('sale', 'purchase', 'list', 'delist', 'mint', 'transfer') THEN
    IF NEW.collection_address IS NULL OR NEW.collection_address = '' THEN
      RAISE EXCEPTION 'collection_address is required for % activities', NEW.activity_type;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to validate collection_address on insert
DROP TRIGGER IF EXISTS validate_activity_collection_address_trigger ON activities;
CREATE TRIGGER validate_activity_collection_address_trigger
  BEFORE INSERT ON activities
  FOR EACH ROW
  EXECUTE FUNCTION validate_activity_collection_address();

-- Add helpful comment
COMMENT ON FUNCTION validate_activity_collection_address() IS 
  'Ensures that marketplace-related activities (sale, purchase, list, delist, mint, transfer) always have a collection_address populated. This is critical for collection statistics to work correctly.';

-- Create an index on collection_address for better query performance
CREATE INDEX IF NOT EXISTS idx_activities_collection_address 
  ON activities(collection_address) 
  WHERE collection_address IS NOT NULL;

-- Create a composite index for collection statistics queries
CREATE INDEX IF NOT EXISTS idx_activities_collection_stats 
  ON activities(collection_address, activity_type, created_at, price) 
  WHERE activity_type IN ('sale', 'purchase') 
    AND collection_address IS NOT NULL;