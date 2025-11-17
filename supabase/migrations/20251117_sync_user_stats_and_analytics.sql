-- ============================================================================
-- SYNC USER STATS ACROSS TABLES - FIX CONFLICTS AND CONFUSION
-- ============================================================================
-- Problem: nfts_sold/nfts_bought in users table and user_tracking_analytics
-- materialized view were getting out of sync
--
-- Solution: 
-- 1. Make activities table the single source of truth
-- 2. Create trigger to auto-refresh materialized view
-- 3. Ensure users table stays in sync with activities
-- 4. Add helper functions to manually sync if needed
-- ============================================================================

-- ============================================================================
-- STEP 1: Recalculate users table from activities (source of truth)
-- ============================================================================

DO $$
DECLARE
  rows_updated INTEGER;
BEGIN
  RAISE NOTICE 'Recalculating user statistics from activities table...';
  
  WITH user_sales AS (
    SELECT 
      LOWER(seller_address) as wallet,
      COUNT(*) as sales_count
    FROM activities
    WHERE activity_type IN ('sale', 'auction_completed')
      AND seller_address IS NOT NULL
    GROUP BY LOWER(seller_address)
  ),
  user_purchases AS (
    SELECT 
      LOWER(buyer_address) as wallet,
      COUNT(*) as purchases_count
    FROM activities
    WHERE activity_type IN ('purchase', 'auction_completed')
      AND buyer_address IS NOT NULL
    GROUP BY LOWER(buyer_address)
  ),
  user_deploys AS (
    SELECT 
      u.wallet_address as wallet,
      COUNT(DISTINCT uc.contract_address) as deploys_count
    FROM users u
    LEFT JOIN user_contracts uc ON u.id = uc.user_id
    GROUP BY u.wallet_address
  )
  UPDATE users u
  SET 
    nfts_sold = COALESCE(us.sales_count, 0),
    nfts_bought = COALESCE(up.purchases_count, 0),
    collections_deployed = COALESCE(ud.deploys_count, 0),
    updated_at = NOW()
  FROM user_sales us
  FULL OUTER JOIN user_purchases up ON us.wallet = up.wallet
  FULL OUTER JOIN user_deploys ud ON COALESCE(us.wallet, up.wallet) = LOWER(ud.wallet)
  WHERE LOWER(u.wallet_address) = COALESCE(us.wallet, up.wallet, LOWER(ud.wallet));
  
  GET DIAGNOSTICS rows_updated = ROW_COUNT;
  RAISE NOTICE 'Updated % user records with correct statistics', rows_updated;
END $$;

-- ============================================================================
-- STEP 2: Improve the activity trigger to handle all sale types
-- ============================================================================

CREATE OR REPLACE FUNCTION update_user_stats_from_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Update stats for seller (sales - includes regular sales AND auction completions)
  IF NEW.activity_type IN ('sale', 'auction_completed') AND NEW.seller_address IS NOT NULL THEN
    UPDATE users
    SET 
      nfts_sold = COALESCE(nfts_sold, 0) + 1,
      updated_at = NOW()
    WHERE LOWER(wallet_address) = LOWER(NEW.seller_address);
  END IF;
  
  -- Update stats for buyer (purchases - includes regular purchases AND auction wins)
  IF NEW.activity_type IN ('purchase', 'auction_completed') AND NEW.buyer_address IS NOT NULL THEN
    UPDATE users
    SET 
      nfts_bought = COALESCE(nfts_bought, 0) + 1,
      updated_at = NOW()
    WHERE LOWER(wallet_address) = LOWER(NEW.buyer_address);
  END IF;
  
  RETURN NEW;
END;
$$;

-- Recreate trigger
DROP TRIGGER IF EXISTS update_user_stats_trigger ON activities;
CREATE TRIGGER update_user_stats_trigger
  AFTER INSERT ON activities
  FOR EACH ROW
  EXECUTE FUNCTION update_user_stats_from_activity();

COMMENT ON FUNCTION update_user_stats_from_activity() IS 
  'Automatically updates user statistics (nfts_sold, nfts_bought) when activities are recorded. Handles both regular sales/purchases and auction completions.';

-- ============================================================================
-- STEP 3: Auto-refresh materialized view after activity changes
-- ============================================================================

CREATE OR REPLACE FUNCTION refresh_analytics_on_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Refresh the materialized view in the background
  -- Using CONCURRENTLY so it doesn't lock the view
  PERFORM refresh_user_tracking_analytics();
  RETURN NEW;
END;
$$;

-- Create trigger to auto-refresh analytics after bulk activity inserts
-- Note: This might be expensive, consider running on a schedule instead
DROP TRIGGER IF EXISTS refresh_analytics_trigger ON activities;
CREATE TRIGGER refresh_analytics_trigger
  AFTER INSERT ON activities
  FOR EACH STATEMENT -- Only runs once per statement, not per row
  EXECUTE FUNCTION refresh_analytics_on_activity();

COMMENT ON FUNCTION refresh_analytics_on_activity() IS 
  'Auto-refreshes user_tracking_analytics materialized view after activities are inserted. This keeps the analytics view in sync with the activities table.';

-- ============================================================================
-- STEP 4: Add sync function to manually fix discrepancies
-- ============================================================================

CREATE OR REPLACE FUNCTION sync_user_stats_with_activities()
RETURNS TABLE(
  wallet_address TEXT,
  old_nfts_sold INTEGER,
  new_nfts_sold BIGINT,
  old_nfts_bought INTEGER,
  new_nfts_bought BIGINT,
  old_collections_deployed INTEGER,
  new_collections_deployed BIGINT,
  changed BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  WITH activity_counts AS (
    SELECT 
      LOWER(u.wallet_address) as wallet,
      u.nfts_sold as current_sold,
      u.nfts_bought as current_bought,
      u.collections_deployed as current_deployed,
      COALESCE(sales.count, 0) as actual_sold,
      COALESCE(purchases.count, 0) as actual_bought,
      COALESCE(deploys.count, 0) as actual_deployed
    FROM users u
    LEFT JOIN (
      SELECT LOWER(seller_address) as wallet, COUNT(*) as count
      FROM activities
      WHERE activity_type IN ('sale', 'auction_completed') AND seller_address IS NOT NULL
      GROUP BY LOWER(seller_address)
    ) sales ON LOWER(u.wallet_address) = sales.wallet
    LEFT JOIN (
      SELECT LOWER(buyer_address) as wallet, COUNT(*) as count
      FROM activities
      WHERE activity_type IN ('purchase', 'auction_completed') AND buyer_address IS NOT NULL
      GROUP BY LOWER(buyer_address)
    ) purchases ON LOWER(u.wallet_address) = purchases.wallet
    LEFT JOIN (
      SELECT u2.wallet_address as wallet, COUNT(DISTINCT uc.contract_address) as count
      FROM users u2
      LEFT JOIN user_contracts uc ON u2.id = uc.user_id
      GROUP BY u2.wallet_address
    ) deploys ON LOWER(u.wallet_address) = LOWER(deploys.wallet)
  )
  UPDATE users u
  SET 
    nfts_sold = ac.actual_sold,
    nfts_bought = ac.actual_bought,
    collections_deployed = ac.actual_deployed,
    updated_at = NOW()
  FROM activity_counts ac
  WHERE LOWER(u.wallet_address) = ac.wallet
    AND (
      u.nfts_sold != ac.actual_sold OR
      u.nfts_bought != ac.actual_bought OR
      u.collections_deployed != ac.actual_deployed
    )
  RETURNING 
    u.wallet_address,
    ac.current_sold as old_nfts_sold,
    ac.actual_sold as new_nfts_sold,
    ac.current_bought as old_nfts_bought,
    ac.actual_bought as new_nfts_bought,
    ac.current_deployed as old_collections_deployed,
    ac.actual_deployed as new_collections_deployed,
    TRUE as changed;
END;
$$;

COMMENT ON FUNCTION sync_user_stats_with_activities() IS 
  'Manually syncs user statistics (nfts_sold, nfts_bought, collections_deployed) with actual counts from activities table. Returns only users that had discrepancies. Run this if you suspect data is out of sync.';

-- ============================================================================
-- STEP 5: Refresh the materialized view now
-- ============================================================================

SELECT refresh_user_tracking_analytics();

-- ============================================================================
-- STEP 6: Add scheduled job to refresh analytics view hourly
-- ============================================================================

-- Check if pg_cron extension is available and create job
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    -- Remove old job if exists
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'hourly-analytics-refresh') THEN
      PERFORM cron.unschedule('hourly-analytics-refresh');
    END IF;
    
    -- Schedule new job to refresh analytics every hour
    PERFORM cron.schedule(
      'hourly-analytics-refresh',
      '0 * * * *', -- Every hour at minute 0
      'SELECT refresh_user_tracking_analytics();'
    );
    
    RAISE NOTICE 'Scheduled hourly analytics refresh via pg_cron';
  ELSE
    RAISE NOTICE 'pg_cron not available - analytics view will need manual refresh or use trigger';
  END IF;
END $$;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check if any users still have discrepancies (should return 0 rows)
DO $$
DECLARE
  discrepancy_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO discrepancy_count
  FROM (
    SELECT 
      u.wallet_address,
      u.nfts_sold,
      COALESCE(sales.count, 0) as actual_sales,
      u.nfts_bought,
      COALESCE(purchases.count, 0) as actual_purchases
    FROM users u
    LEFT JOIN (
      SELECT LOWER(seller_address) as wallet, COUNT(*) as count
      FROM activities
      WHERE activity_type IN ('sale', 'auction_completed') AND seller_address IS NOT NULL
      GROUP BY LOWER(seller_address)
    ) sales ON LOWER(u.wallet_address) = sales.wallet
    LEFT JOIN (
      SELECT LOWER(buyer_address) as wallet, COUNT(*) as count
      FROM activities
      WHERE activity_type IN ('purchase', 'auction_completed') AND buyer_address IS NOT NULL
      GROUP BY LOWER(buyer_address)
    ) purchases ON LOWER(u.wallet_address) = purchases.wallet
    WHERE u.nfts_sold != COALESCE(sales.count, 0) OR u.nfts_bought != COALESCE(purchases.count, 0)
  ) discrepancies;
  
  IF discrepancy_count = 0 THEN
    RAISE NOTICE '✓ All user statistics are in sync with activities table!';
  ELSE
    RAISE WARNING '⚠ Found % users with discrepancies - run sync_user_stats_with_activities() to fix', discrepancy_count;
  END IF;
END $$;

-- ============================================================================
-- DOCUMENTATION
-- ============================================================================

COMMENT ON TRIGGER update_user_stats_trigger ON activities IS
  'Automatically updates users.nfts_sold and users.nfts_bought when new activities are created. Keeps users table in sync with activities table (single source of truth).';

COMMENT ON TRIGGER refresh_analytics_trigger ON activities IS
  'Auto-refreshes user_tracking_analytics materialized view after activity inserts. This keeps the admin analytics dashboard data current.';
