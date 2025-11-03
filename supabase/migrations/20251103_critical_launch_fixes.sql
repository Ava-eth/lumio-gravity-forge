-- ============================================================================
-- CRITICAL PRE-LAUNCH FIXES
-- ============================================================================
-- This migration fixes critical issues discovered during launch audit:
-- 1. Add missing activity types (auction_completed, auction_start, auction_bid)
-- 2. Fix floor price trigger to prevent excessive inserts
-- 3. Add delist activity tracking
-- 4. Add duplicate activity prevention
-- 5. Ensure all user actions are properly tracked
-- ============================================================================

-- ============================================================================
-- FIX 1: Add Missing Activity Types
-- ============================================================================
ALTER TABLE activities
DROP CONSTRAINT IF EXISTS activities_activity_type_check;

ALTER TABLE activities
ADD CONSTRAINT activities_activity_type_check 
CHECK (activity_type IN (
  'mint',
  'list',
  'delist',
  'sale',
  'purchase',
  'transfer',
  'like',
  'deploy',
  'auction_start',
  'auction_bid',
  'auction_completed'
));

-- ============================================================================
-- FIX 2: Prevent Duplicate Activities
-- ============================================================================
-- Add unique index to prevent duplicate activity inserts
-- Allows NULL transaction_hash for activities without blockchain tx
-- Note: token_id is INTEGER/BIGINT, so we use -1 as sentinel instead of ''
CREATE UNIQUE INDEX IF NOT EXISTS idx_activities_unique_tx 
ON activities(
  COALESCE(transaction_hash, ''), 
  activity_type, 
  COALESCE(collection_address, ''),
  COALESCE(token_id, -1),
  user_id,
  created_at
)
WHERE transaction_hash IS NOT NULL OR (collection_address IS NOT NULL AND token_id IS NOT NULL);

COMMENT ON INDEX idx_activities_unique_tx IS 
'Prevents duplicate activity records for the same transaction/NFT/user combination';

-- ============================================================================
-- FIX 3: Remove Floor Price INSERT from Listing Trigger
-- ============================================================================
-- The current trigger inserts a new row on EVERY listing change
-- This causes massive table bloat and is unnecessary
-- Only the hourly snapshot should INSERT rows

DROP FUNCTION IF EXISTS update_floor_price_on_listing() CASCADE;

-- New version: NO INSERT, floor price calculated on-demand in queries
CREATE OR REPLACE FUNCTION update_floor_price_on_listing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Only proceed if this is a relevant change
  IF TG_OP = 'UPDATE' THEN
    IF (OLD.is_listed = NEW.is_listed AND OLD.price = NEW.price) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Note: We don't insert into collection_floor_price_cache here anymore
  -- Floor prices are calculated on-demand in get_collection_statistics()
  -- Only the hourly snapshot_floor_prices() function should insert rows
  
  RETURN NEW;
END;
$$;

-- Recreate trigger
DROP TRIGGER IF EXISTS trigger_update_floor_price_on_listing ON nft_metadata;
CREATE TRIGGER trigger_update_floor_price_on_listing
  AFTER INSERT OR UPDATE OF is_listed, price
  ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION update_floor_price_on_listing();

COMMENT ON FUNCTION update_floor_price_on_listing() IS
'Lightweight trigger that fires on listing changes but does NOT insert floor price snapshots. Only hourly snapshot_floor_prices() should insert.';

-- ============================================================================
-- FIX 4: Add Delist Activity Tracking
-- ============================================================================
CREATE OR REPLACE FUNCTION log_marketplace_delist()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  user_id_val UUID;
  nft_data RECORD;
BEGIN
  -- Only log if NFT was listed and now is not
  IF NOT (OLD.is_listed = true AND NEW.is_listed = false) THEN
    RETURN NEW;
  END IF;

  -- Get user ID from wallet address
  SELECT id INTO user_id_val 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(NEW.owner_address);
  
  -- Get NFT metadata
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id
  LIMIT 1;
  
  -- Log delist activity
  IF user_id_val IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      seller_address,
      created_at
    ) VALUES (
      user_id_val,
      'delist',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      NEW.owner_address,
      NOW()
    );
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for delist
DROP TRIGGER IF EXISTS trigger_log_marketplace_delist ON nft_metadata;
CREATE TRIGGER trigger_log_marketplace_delist
AFTER UPDATE OF is_listed ON nft_metadata
FOR EACH ROW
EXECUTE FUNCTION log_marketplace_delist();

-- ============================================================================
-- FIX 5: Ensure Listing Trigger Doesn't Fire for Delists
-- ============================================================================
-- Update existing listing function to not fire on delist
DROP FUNCTION IF EXISTS log_marketplace_listing() CASCADE;

CREATE OR REPLACE FUNCTION log_marketplace_listing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  user_id_val UUID;
  nft_data RECORD;
BEGIN
  -- Only log if NFT is being listed (not delisted)
  IF NOT (NEW.is_listed = true AND (OLD.is_listed = false OR OLD.is_listed IS NULL)) THEN
    RETURN NEW;
  END IF;

  -- Get user ID from wallet address
  SELECT id INTO user_id_val 
  FROM users 
  WHERE LOWER(wallet_address) = LOWER(NEW.owner_address);
  
  -- Get NFT metadata
  SELECT name, image_url INTO nft_data
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(NEW.collection_address)
  AND token_id = NEW.token_id
  LIMIT 1;
  
  -- Log listing activity
  IF user_id_val IS NOT NULL THEN
    INSERT INTO activities (
      user_id,
      activity_type,
      price,
      currency,
      nft_name,
      nft_image_url,
      collection_address,
      token_id,
      seller_address,
      created_at
    ) VALUES (
      user_id_val,
      'list',
      NEW.price,
      'G',
      COALESCE(nft_data.name, 'NFT #' || NEW.token_id),
      nft_data.image_url,
      NEW.collection_address,
      NEW.token_id,
      NEW.owner_address,
      NOW()
    );
  END IF;
  
  RETURN NEW;
END;
$$;

-- Recreate listing trigger
DROP TRIGGER IF EXISTS trigger_log_marketplace_listing ON nft_metadata;
CREATE TRIGGER trigger_log_marketplace_listing
AFTER UPDATE OF is_listed ON nft_metadata
FOR EACH ROW
EXECUTE FUNCTION log_marketplace_listing();

-- ============================================================================
-- FIX 6: Add Helper Function to Log Activities Safely
-- ============================================================================
-- This function can be called from the app to log activities with duplicate prevention
CREATE OR REPLACE FUNCTION log_user_activity(
  p_user_wallet TEXT,
  p_activity_type TEXT,
  p_collection_address TEXT DEFAULT NULL,
  p_token_id TEXT DEFAULT NULL,
  p_price NUMERIC DEFAULT NULL,
  p_transaction_hash TEXT DEFAULT NULL,
  p_from_address TEXT DEFAULT NULL,
  p_to_address TEXT DEFAULT NULL,
  p_nft_name TEXT DEFAULT NULL,
  p_nft_image_url TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  user_id_val UUID;
  activity_id UUID;
BEGIN
  -- Get user ID
  SELECT id INTO user_id_val
  FROM users
  WHERE LOWER(wallet_address) = LOWER(p_user_wallet);

  IF user_id_val IS NULL THEN
    RAISE EXCEPTION 'User not found for wallet: %', p_user_wallet;
  END IF;

  -- Insert activity (will fail if duplicate due to unique index)
  INSERT INTO activities (
    user_id,
    activity_type,
    collection_address,
    token_id,
    price,
    currency,
    transaction_hash,
    from_address,
    to_address,
    nft_name,
    nft_image_url,
    seller_address,
    buyer_address
  ) VALUES (
    user_id_val,
    p_activity_type,
    p_collection_address,
    p_token_id,
    p_price,
    'G',
    p_transaction_hash,
    p_from_address,
    p_to_address,
    p_nft_name,
    p_nft_image_url,
    CASE WHEN p_activity_type IN ('sale', 'list', 'delist') THEN p_from_address END,
    CASE WHEN p_activity_type = 'purchase' THEN p_to_address END
  )
  RETURNING id INTO activity_id;

  RETURN activity_id;
EXCEPTION
  WHEN unique_violation THEN
    -- Activity already exists, return NULL
    RETURN NULL;
END;
$$;

COMMENT ON FUNCTION log_user_activity IS
'Safely logs user activities with automatic duplicate prevention. Returns activity ID or NULL if duplicate.';

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================
-- Run these to verify the fixes worked:

-- Check activity types are correct:
-- SELECT constraint_name, check_clause FROM information_schema.check_constraints WHERE constraint_name LIKE '%activity_type%';

-- Check unique index exists:
-- SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'activities' AND indexname = 'idx_activities_unique_tx';

-- Check triggers exist:
-- SELECT trigger_name, event_manipulation, event_object_table FROM information_schema.triggers WHERE event_object_table = 'nft_metadata';

-- Test activity logging:
-- SELECT log_user_activity('YOUR_WALLET', 'mint', '0x123...', '1', 100, '0xTXHASH...');
