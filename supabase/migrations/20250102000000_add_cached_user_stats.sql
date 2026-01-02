-- Add cached stats columns to users table
-- These are updated hourly via cron job for instant profile loading

ALTER TABLE users
ADD COLUMN IF NOT EXISTS cached_portfolio_value NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS cached_followers_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS stats_last_updated_at TIMESTAMPTZ DEFAULT NOW();

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_users_stats_last_updated ON users(stats_last_updated_at);

-- Function to update user stats cache for a single user
CREATE OR REPLACE FUNCTION update_user_stats_cache(user_wallet_address TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id UUID;
  v_portfolio_value NUMERIC := 0;
  v_followers_count INTEGER := 0;
  v_nft_collection_stats RECORD;
  v_floor_price NUMERIC;
BEGIN
  -- Normalize wallet address to lowercase
  user_wallet_address := LOWER(user_wallet_address);
  
  -- Get user ID
  SELECT id INTO v_user_id
  FROM users
  WHERE LOWER(wallet_address) = user_wallet_address;
  
  IF v_user_id IS NULL THEN
    RAISE NOTICE 'User not found: %', user_wallet_address;
    RETURN;
  END IF;
  
  -- Calculate portfolio value using floor prices
  -- Get unique collection addresses owned by user
  FOR v_nft_collection_stats IN
    SELECT 
      LOWER(collection_address) as collection_address,
      COUNT(*) as nft_count
    FROM nft_enriched_view
    WHERE LOWER(owner_address) = user_wallet_address
    GROUP BY LOWER(collection_address)
  LOOP
    -- Get floor price from active marketplace listings
    -- Check BOTH marketplace_items (Lumio) AND external_marketplace_items (Open Market)
    SELECT MIN(price) INTO v_floor_price
    FROM (
      SELECT price FROM marketplace_items 
      WHERE LOWER(contract_address) = v_nft_collection_stats.collection_address
        AND is_active = true
        AND price > 0
      UNION ALL
      SELECT price FROM external_marketplace_items
      WHERE LOWER(collection_address) = v_nft_collection_stats.collection_address
        AND is_active = true
        AND price > 0
    ) combined_listings;
    
    -- Add to portfolio value
    IF v_floor_price IS NOT NULL AND v_floor_price > 0 THEN
      v_portfolio_value := v_portfolio_value + (v_floor_price * v_nft_collection_stats.nft_count);
    END IF;
  END LOOP;
  
  -- Get followers count
  SELECT COUNT(*) INTO v_followers_count
  FROM user_follows
  WHERE following_id = v_user_id;
  
  -- Update user record
  UPDATE users
  SET 
    cached_portfolio_value = v_portfolio_value,
    cached_followers_count = v_followers_count,
    stats_last_updated_at = NOW()
  WHERE id = v_user_id;
  
END;
$$;

-- Function to update stats for all users (called by cron)
CREATE OR REPLACE FUNCTION update_all_user_stats_cache()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user RECORD;
  v_updated_count INTEGER := 0;
BEGIN
  -- Update stats for users who have NFTs or followers
  -- Only update users who haven't been updated in the last hour
  FOR v_user IN
    SELECT DISTINCT wallet_address
    FROM users
    WHERE (
      -- Users with NFTs
      EXISTS (SELECT 1 FROM nft_enriched_view WHERE LOWER(owner_address) = LOWER(users.wallet_address))
      OR
      -- Users with followers
      EXISTS (SELECT 1 FROM user_follows WHERE following_id = users.id)
    )
    AND (
      stats_last_updated_at IS NULL 
      OR stats_last_updated_at < NOW() - INTERVAL '55 minutes'
    )
    LIMIT 100 -- Process 100 users per run to avoid timeout
  LOOP
    PERFORM update_user_stats_cache(v_user.wallet_address);
    v_updated_count := v_updated_count + 1;
  END LOOP;
  
  RAISE NOTICE 'Updated stats cache for % users', v_updated_count;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION update_user_stats_cache(TEXT) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION update_all_user_stats_cache() TO authenticated, anon;

-- Schedule cron job to run every hour
-- Note: This requires pg_cron extension
SELECT cron.schedule(
  'update-user-stats-cache',
  '0 * * * *', -- Every hour at minute 0
  $$SELECT update_all_user_stats_cache()$$
);

-- Initial backfill for existing users (run once)
-- This will be executed when the migration runs
-- Comment out after first run if needed
DO $$
DECLARE
  v_user RECORD;
BEGIN
  FOR v_user IN
    SELECT wallet_address
    FROM users
    WHERE EXISTS (
      SELECT 1 FROM nft_enriched_view 
      WHERE owner_address = LOWER(users.wallet_address)
    )
    LIMIT 50 -- Start with 50 users
  LOOP
    PERFORM update_user_stats_cache(v_user.wallet_address);
  END LOOP;
END;
$$;
