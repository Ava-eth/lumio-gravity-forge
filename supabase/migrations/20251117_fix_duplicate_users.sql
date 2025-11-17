-- ============================================================================
-- FIX DUPLICATE USERS CAUSED BY CASE SENSITIVITY
-- ============================================================================
-- Problem: Wallet addresses stored with different casing create duplicate user records
-- Solution: 
-- 1. Find all duplicate users
-- 2. Merge duplicate records (keep oldest, migrate data)
-- 3. Add unique constraint on lowercase wallet_address
-- 4. Prevent future duplicates
-- ============================================================================

-- ============================================================================
-- STEP 1: Analyze duplicate users
-- ============================================================================

DO $$
DECLARE
  duplicate_count INTEGER;
  duplicate_record RECORD;
BEGIN
  RAISE NOTICE 'Checking for duplicate user records...';
  
  SELECT COUNT(*) INTO duplicate_count
  FROM (
    SELECT LOWER(wallet_address) as addr
    FROM users
    GROUP BY LOWER(wallet_address)
    HAVING COUNT(*) > 1
  ) dups;
  
  IF duplicate_count > 0 THEN
    RAISE WARNING 'Found % wallet addresses with duplicate entries!', duplicate_count;
    
    -- Log each duplicate
    FOR duplicate_record IN
      SELECT 
        LOWER(wallet_address) as normalized_address,
        COUNT(*) as count,
        array_agg(id ORDER BY created_at) as user_ids,
        array_agg(wallet_address ORDER BY created_at) as addresses,
        array_agg(display_name ORDER BY created_at) as names
      FROM users
      GROUP BY LOWER(wallet_address)
      HAVING COUNT(*) > 1
    LOOP
      RAISE NOTICE 'Duplicate: % (% records) - IDs: %', 
        duplicate_record.normalized_address, 
        duplicate_record.count,
        duplicate_record.user_ids;
    END LOOP;
  ELSE
    RAISE NOTICE 'No duplicate users found!';
  END IF;
END $$;

-- ============================================================================
-- STEP 2: Create function to merge duplicate users
-- ============================================================================

-- First, temporarily drop the existing unique constraint if it exists
-- This allows us to perform the merge operations
DO $$
BEGIN
  -- Drop existing constraints on wallet_address
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'users_wallet_address_key' 
    AND conrelid = 'users'::regclass
  ) THEN
    ALTER TABLE users DROP CONSTRAINT users_wallet_address_key;
    RAISE NOTICE 'Dropped existing wallet_address unique constraint';
  END IF;
  
  -- Drop existing unique index if it exists
  DROP INDEX IF EXISTS idx_users_wallet_address_unique;
END $$;

CREATE OR REPLACE FUNCTION merge_duplicate_users()
RETURNS TABLE(
  kept_user_id UUID,
  removed_user_ids UUID[],
  kept_wallet_address TEXT,
  merge_details TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  dup_record RECORD;
  oldest_user RECORD;
  newer_user RECORD;
  merge_count INTEGER := 0;
BEGIN
  -- For each wallet address with duplicates
  FOR dup_record IN
    SELECT 
      LOWER(u.wallet_address) as normalized_addr,
      array_agg(u.id ORDER BY u.created_at) as all_ids,
      array_agg(u.wallet_address ORDER BY u.created_at) as all_addresses
    FROM users u
    GROUP BY LOWER(u.wallet_address)
    HAVING COUNT(*) > 1
  LOOP
    -- Get the oldest user (keep this one)
    SELECT * INTO oldest_user
    FROM users
    WHERE id = dup_record.all_ids[1];
    
    -- Normalize the oldest user's wallet address
    UPDATE users
    SET wallet_address = LOWER(oldest_user.wallet_address)
    WHERE id = oldest_user.id;
    
    -- Merge data from newer duplicates into oldest user
    FOR i IN 2..array_length(dup_record.all_ids, 1) LOOP
      SELECT * INTO newer_user
      FROM users
      WHERE id = dup_record.all_ids[i];
      
      -- Merge statistics and profile data
      -- Keep the BEST data from both records (prefer non-null, higher stats)
      UPDATE users
      SET 
        -- Take maximum values for statistics
        nfts_sold = GREATEST(COALESCE(nfts_sold, 0), COALESCE(newer_user.nfts_sold, 0)),
        nfts_bought = GREATEST(COALESCE(nfts_bought, 0), COALESCE(newer_user.nfts_bought, 0)),
        collections_deployed = GREATEST(COALESCE(collections_deployed, 0), COALESCE(newer_user.collections_deployed, 0)),
        -- Keep non-null profile values (prefer newer if both have data, otherwise take whichever exists)
        display_name = CASE 
          WHEN newer_user.display_name IS NOT NULL THEN newer_user.display_name
          ELSE display_name
        END,
        bio = CASE 
          WHEN newer_user.bio IS NOT NULL THEN newer_user.bio
          ELSE bio
        END,
        avatar_url = CASE 
          WHEN newer_user.avatar_url IS NOT NULL THEN newer_user.avatar_url
          ELSE avatar_url
        END,
        banner_url = CASE 
          WHEN newer_user.banner_url IS NOT NULL THEN newer_user.banner_url
          ELSE banner_url
        END,
        website_url = CASE 
          WHEN newer_user.website_url IS NOT NULL THEN newer_user.website_url
          ELSE website_url
        END,
        twitter_url = CASE 
          WHEN newer_user.twitter_url IS NOT NULL THEN newer_user.twitter_url
          ELSE twitter_url
        END,
        instagram_url = CASE 
          WHEN newer_user.instagram_url IS NOT NULL THEN newer_user.instagram_url
          ELSE instagram_url
        END,
        updated_at = NOW()
      WHERE id = oldest_user.id;
      
      -- Update foreign key references to point to the kept user
      -- Update user_contracts
      UPDATE user_contracts
      SET user_id = oldest_user.id
      WHERE user_id = newer_user.id;
      
      -- Update user_follows (following)
      UPDATE user_follows
      SET follower_id = oldest_user.id
      WHERE follower_id = newer_user.id
        AND NOT EXISTS (
          SELECT 1 FROM user_follows 
          WHERE follower_id = oldest_user.id AND following_id = user_follows.following_id
        );
      
      -- Update user_follows (followers)
      UPDATE user_follows
      SET following_id = oldest_user.id
      WHERE following_id = newer_user.id
        AND NOT EXISTS (
          SELECT 1 FROM user_follows 
          WHERE follower_id = user_follows.follower_id AND following_id = oldest_user.id
        );
      
      -- Update collection_follows (uses user_wallet, not user_id)
      UPDATE collection_follows
      SET user_wallet = LOWER(oldest_user.wallet_address)
      WHERE LOWER(user_wallet) = LOWER(newer_user.wallet_address)
        AND NOT EXISTS (
          SELECT 1 FROM collection_follows 
          WHERE LOWER(user_wallet) = LOWER(oldest_user.wallet_address) 
          AND collection_address = collection_follows.collection_address
        );
      
      -- Update reward_claims (uses user_wallet, not user_id)
      UPDATE reward_claims
      SET user_wallet = LOWER(oldest_user.wallet_address)
      WHERE LOWER(user_wallet) = LOWER(newer_user.wallet_address);
      
      -- Update bootcamp signups (has both user_id and wallet_address)
      UPDATE bootcamp_signups
      SET user_id = oldest_user.id,
          wallet_address = LOWER(oldest_user.wallet_address)
      WHERE user_id = newer_user.id;
      
      -- Update user_bootcamp_progress (uses user_address, not user_id)
      UPDATE user_bootcamp_progress
      SET user_address = LOWER(oldest_user.wallet_address)
      WHERE LOWER(user_address) = LOWER(newer_user.wallet_address)
        AND NOT EXISTS (
          SELECT 1 FROM user_bootcamp_progress 
          WHERE LOWER(user_address) = LOWER(oldest_user.wallet_address) 
          AND class_id = user_bootcamp_progress.class_id
        );
      
      -- Delete duplicate follows that would violate constraints
      DELETE FROM user_follows WHERE follower_id = newer_user.id;
      DELETE FROM user_follows WHERE following_id = newer_user.id;
      DELETE FROM collection_follows WHERE LOWER(user_wallet) = LOWER(newer_user.wallet_address);
      DELETE FROM bootcamp_signups WHERE user_id = newer_user.id;
      DELETE FROM user_bootcamp_progress WHERE LOWER(user_address) = LOWER(newer_user.wallet_address);
      
      -- Delete the duplicate user
      DELETE FROM users WHERE id = newer_user.id;
      
      RAISE NOTICE 'Merged user % into %', newer_user.id, oldest_user.id;
      merge_count := merge_count + 1;
    END LOOP;
    
    -- Return the merge result
    RETURN QUERY SELECT 
      oldest_user.id,
      dup_record.all_ids[2:array_length(dup_record.all_ids, 1)],
      oldest_user.wallet_address,
      format('Merged %s duplicate(s)', array_length(dup_record.all_ids, 1) - 1);
  END LOOP;
  
  RAISE NOTICE 'Total duplicates merged: %', merge_count;
END;
$$;

-- ============================================================================
-- STEP 3: Execute the merge
-- ============================================================================

DO $$
DECLARE
  merge_result RECORD;
  total_merged INTEGER := 0;
BEGIN
  RAISE NOTICE 'Starting duplicate user merge process...';
  
  FOR merge_result IN SELECT * FROM merge_duplicate_users() LOOP
    RAISE NOTICE 'Kept user %, removed %, wallet: %', 
      merge_result.kept_user_id,
      merge_result.removed_user_ids,
      merge_result.kept_wallet_address;
    total_merged := total_merged + 1;
  END LOOP;
  
  IF total_merged = 0 THEN
    RAISE NOTICE 'No duplicate users to merge.';
  ELSE
    RAISE NOTICE 'Successfully merged % duplicate user groups!', total_merged;
  END IF;
END $$;

-- ============================================================================
-- STEP 4: Add unique constraint to prevent future duplicates
-- ============================================================================

-- First, ensure all wallet addresses are lowercase
UPDATE users SET wallet_address = LOWER(wallet_address);

-- Create unique index on lowercase wallet_address
DROP INDEX IF EXISTS idx_users_wallet_address_unique;
CREATE UNIQUE INDEX idx_users_wallet_address_unique ON users (LOWER(wallet_address));

COMMENT ON INDEX idx_users_wallet_address_unique IS
  'Ensures wallet addresses are unique regardless of case. Prevents duplicate user accounts for the same wallet.';

-- ============================================================================
-- STEP 5: Update insert/upsert functions to always use lowercase
-- ============================================================================

-- Create trigger to automatically lowercase wallet addresses on insert/update
CREATE OR REPLACE FUNCTION normalize_user_wallet_address()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.wallet_address = LOWER(NEW.wallet_address);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_wallet_trigger ON users;
CREATE TRIGGER normalize_wallet_trigger
  BEFORE INSERT OR UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION normalize_user_wallet_address();

COMMENT ON FUNCTION normalize_user_wallet_address() IS
  'Automatically converts wallet addresses to lowercase to prevent case-sensitivity issues';

-- ============================================================================
-- STEP 6: Refresh user_tracking_analytics materialized view
-- ============================================================================

-- After merging duplicate users, refresh the analytics view to remove duplicates
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_matviews WHERE matviewname = 'user_tracking_analytics'
  ) THEN
    RAISE NOTICE 'Refreshing user_tracking_analytics materialized view...';
    REFRESH MATERIALIZED VIEW CONCURRENTLY user_tracking_analytics;
    RAISE NOTICE '✓ Analytics view refreshed!';
  ELSE
    RAISE NOTICE 'user_tracking_analytics view does not exist, skipping refresh';
  END IF;
END $$;

-- ============================================================================
-- STEP 7: Verify no duplicates remain
-- ============================================================================

DO $$
DECLARE
  remaining_duplicates INTEGER;
BEGIN
  SELECT COUNT(*) INTO remaining_duplicates
  FROM (
    SELECT LOWER(wallet_address)
    FROM users
    GROUP BY LOWER(wallet_address)
    HAVING COUNT(*) > 1
  ) dups;
  
  IF remaining_duplicates = 0 THEN
    RAISE NOTICE '✓ No duplicate users remain! All wallet addresses are now unique.';
  ELSE
    RAISE WARNING '⚠ Still found % duplicate wallet addresses!', remaining_duplicates;
  END IF;
END $$;
