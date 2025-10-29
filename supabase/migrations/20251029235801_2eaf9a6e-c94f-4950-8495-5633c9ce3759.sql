-- ============================================
-- AUTOMATIC USER STATISTICS UPDATES
-- ============================================

-- Function to update user statistics based on activity
CREATE OR REPLACE FUNCTION update_user_stats_from_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Update stats for seller (sales)
  IF NEW.activity_type = 'sale' AND NEW.seller_address IS NOT NULL THEN
    UPDATE users
    SET 
      nfts_sold = COALESCE(nfts_sold, 0) + 1,
      updated_at = now()
    WHERE LOWER(wallet_address) = LOWER(NEW.seller_address);
  END IF;
  
  -- Update stats for buyer (purchases)
  IF NEW.activity_type = 'purchase' AND NEW.buyer_address IS NOT NULL THEN
    UPDATE users
    SET 
      nfts_bought = COALESCE(nfts_bought, 0) + 1,
      updated_at = now()
    WHERE LOWER(wallet_address) = LOWER(NEW.buyer_address);
  END IF;
  
  -- Update stats for deployer (collections deployed)
  IF NEW.activity_type = 'deploy' AND NEW.from_address IS NOT NULL THEN
    UPDATE users
    SET 
      collections_deployed = COALESCE(collections_deployed, 0) + 1,
      updated_at = now()
    WHERE LOWER(wallet_address) = LOWER(NEW.from_address);
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger for automatic user stats updates
DROP TRIGGER IF EXISTS update_user_stats_trigger ON activities;
CREATE TRIGGER update_user_stats_trigger
  AFTER INSERT ON activities
  FOR EACH ROW
  EXECUTE FUNCTION update_user_stats_from_activity();

COMMENT ON FUNCTION update_user_stats_from_activity() IS 
  'Automatically updates user statistics (nfts_sold, nfts_bought, collections_deployed) when activities are recorded';

-- ============================================
-- RECALCULATE ALL USER STATS FROM ACTIVITIES
-- ============================================

-- Function to recalculate all user stats from existing activities
CREATE OR REPLACE FUNCTION recalculate_all_user_stats()
RETURNS TABLE(
  wallet_address TEXT,
  calculated_sales BIGINT,
  calculated_purchases BIGINT,
  calculated_deploys BIGINT,
  updated BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH user_sales AS (
    SELECT 
      LOWER(a.seller_address) as wallet,
      COUNT(*) as sales_count
    FROM activities a
    WHERE a.activity_type = 'sale'
      AND a.seller_address IS NOT NULL
    GROUP BY LOWER(a.seller_address)
  ),
  user_purchases AS (
    SELECT 
      LOWER(a.buyer_address) as wallet,
      COUNT(*) as purchases_count
    FROM activities a
    WHERE a.activity_type = 'purchase'
      AND a.buyer_address IS NOT NULL
    GROUP BY LOWER(a.buyer_address)
  ),
  user_deploys AS (
    SELECT 
      LOWER(a.from_address) as wallet,
      COUNT(*) as deploys_count
    FROM activities a
    WHERE a.activity_type = 'deploy'
      AND a.from_address IS NOT NULL
    GROUP BY LOWER(a.from_address)
  )
  UPDATE users u
  SET 
    nfts_sold = COALESCE(us.sales_count, 0),
    nfts_bought = COALESCE(up.purchases_count, 0),
    collections_deployed = COALESCE(ud.deploys_count, 0),
    updated_at = now()
  FROM user_sales us
  FULL OUTER JOIN user_purchases up ON us.wallet = up.wallet
  FULL OUTER JOIN user_deploys ud ON COALESCE(us.wallet, up.wallet) = ud.wallet
  WHERE LOWER(u.wallet_address) = COALESCE(us.wallet, up.wallet, ud.wallet)
  RETURNING 
    u.wallet_address,
    COALESCE(us.sales_count, 0) as calculated_sales,
    COALESCE(up.purchases_count, 0) as calculated_purchases,
    COALESCE(ud.deploys_count, 0) as calculated_deploys,
    TRUE as updated;
END;
$$;

COMMENT ON FUNCTION recalculate_all_user_stats() IS 
  'Recalculates all user statistics from the activities table. Run this to fix any inconsistencies.';

-- ============================================
-- RUN INITIAL RECALCULATION
-- ============================================

-- Recalculate stats for all existing users
DO $$
DECLARE
  stats_record RECORD;
  total_updated INTEGER := 0;
BEGIN
  RAISE NOTICE 'Starting user statistics recalculation...';
  
  FOR stats_record IN 
    SELECT * FROM recalculate_all_user_stats()
  LOOP
    total_updated := total_updated + 1;
    RAISE NOTICE 'Updated stats for %: Sales=%, Purchases=%, Deploys=%', 
      stats_record.wallet_address,
      stats_record.calculated_sales,
      stats_record.calculated_purchases,
      stats_record.calculated_deploys;
  END LOOP;
  
  RAISE NOTICE 'Recalculation complete! Updated % users', total_updated;
END $$;

-- ============================================
-- HELPER: Manual recalculation for single user
-- ============================================

CREATE OR REPLACE FUNCTION recalculate_user_stats(user_wallet TEXT)
RETURNS TABLE(
  nfts_sold BIGINT,
  nfts_bought BIGINT,
  collections_deployed BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sales_count BIGINT;
  purchases_count BIGINT;
  deploys_count BIGINT;
BEGIN
  -- Count sales
  SELECT COUNT(*) INTO sales_count
  FROM activities
  WHERE activity_type = 'sale'
    AND LOWER(seller_address) = LOWER(user_wallet);
  
  -- Count purchases
  SELECT COUNT(*) INTO purchases_count
  FROM activities
  WHERE activity_type = 'purchase'
    AND LOWER(buyer_address) = LOWER(user_wallet);
  
  -- Count deploys
  SELECT COUNT(*) INTO deploys_count
  FROM activities
  WHERE activity_type = 'deploy'
    AND LOWER(from_address) = LOWER(user_wallet);
  
  -- Update user record
  UPDATE users
  SET 
    nfts_sold = sales_count,
    nfts_bought = purchases_count,
    collections_deployed = deploys_count,
    updated_at = now()
  WHERE LOWER(wallet_address) = LOWER(user_wallet);
  
  RETURN QUERY SELECT sales_count, purchases_count, deploys_count;
END;
$$;

COMMENT ON FUNCTION recalculate_user_stats(TEXT) IS 
  'Recalculates statistics for a single user from the activities table';