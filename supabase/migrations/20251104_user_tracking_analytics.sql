-- ============================================================================
-- USER TRACKING SYSTEM FOR ADMIN ANALYTICS
-- ============================================================================
-- This migration creates aggregated views and functions for tracking user
-- activity metrics in the admin panel
-- ============================================================================

-- ============================================================================
-- FIX: Add auction activity tracking to useMarketplace hooks
-- ============================================================================

-- First, ensure all auction activity types are in the activities table
-- (This was already done in 20251103_critical_launch_fixes.sql, but verifying)

-- ============================================================================
-- CREATE MATERIALIZED VIEW FOR USER TRACKING ANALYTICS
-- ============================================================================

-- Drop existing view if it exists
DROP MATERIALIZED VIEW IF EXISTS user_tracking_analytics CASCADE;

-- Create materialized view for fast admin queries
CREATE MATERIALIZED VIEW user_tracking_analytics AS
WITH user_wallets AS (
  SELECT DISTINCT
    u.id as user_id,
    u.wallet_address,
    u.display_name,
    u.created_at as user_joined_at
  FROM users u
),
collections_deployed AS (
  SELECT 
    LOWER(u.wallet_address) as wallet_address,
    COUNT(DISTINCT uc.contract_address) as total_collections,
    array_agg(DISTINCT uc.contract_name) as collection_names,
    MAX(uc.deployed_at) as last_activity
  FROM user_contracts uc
  JOIN users u ON uc.user_id = u.id
  GROUP BY LOWER(u.wallet_address)
),
mints AS (
  SELECT 
    LOWER(a.from_address) as wallet_address,
    COUNT(*) as total_mints,
    COUNT(DISTINCT a.collection_address) as collections_minted_from,
    MAX(a.created_at) as last_activity
  FROM activities a
  WHERE a.activity_type = 'mint'
  GROUP BY LOWER(a.from_address)
),
listings AS (
  SELECT 
    LOWER(a.seller_address) as wallet_address,
    COUNT(*) as total_listings,
    COUNT(DISTINCT a.collection_address) as collections_listed_from,
    MAX(a.created_at) as last_activity
  FROM activities a
  WHERE a.activity_type = 'list'
  GROUP BY LOWER(a.seller_address)
),
purchases AS (
  SELECT 
    LOWER(a.buyer_address) as wallet_address,
    COUNT(*) as total_purchases,
    SUM(a.price) as total_spent,
    COUNT(DISTINCT a.collection_address) as collections_bought_from,
    MAX(a.created_at) as last_activity
  FROM activities a
  WHERE a.activity_type = 'purchase'
  GROUP BY LOWER(a.buyer_address)
),
sales AS (
  SELECT 
    LOWER(a.seller_address) as wallet_address,
    COUNT(*) as total_sales,
    SUM(a.price) as total_earned,
    COUNT(DISTINCT a.collection_address) as collections_sold_from,
    MAX(a.created_at) as last_activity
  FROM activities a
  WHERE a.activity_type = 'sale'
  GROUP BY LOWER(a.seller_address)
),
auctions_started AS (
  SELECT 
    LOWER(a.seller_address) as wallet_address,
    COUNT(*) as total_auctions_started,
    COUNT(DISTINCT a.collection_address) as collections_auctioned,
    MAX(a.created_at) as last_activity
  FROM activities a
  WHERE a.activity_type = 'auction_start'
  GROUP BY LOWER(a.seller_address)
),
auctions_won AS (
  SELECT 
    LOWER(a.buyer_address) as wallet_address,
    COUNT(*) as total_auctions_won,
    SUM(a.price) as total_auction_spent,
    MAX(a.created_at) as last_activity
  FROM activities a
  WHERE a.activity_type = 'auction_completed'
  GROUP BY LOWER(a.buyer_address)
)
SELECT 
  uw.user_id,
  uw.wallet_address,
  uw.display_name,
  uw.user_joined_at,
  -- Collections
  COALESCE(cd.total_collections, 0) as total_collections_deployed,
  cd.collection_names as deployed_collection_names,
  cd.last_activity as last_deploy_time,
  -- Mints
  COALESCE(m.total_mints, 0) as total_mints,
  COALESCE(m.collections_minted_from, 0) as collections_minted_from,
  m.last_activity as last_mint_time,
  -- Listings
  COALESCE(l.total_listings, 0) as total_listings,
  COALESCE(l.collections_listed_from, 0) as collections_listed_from,
  l.last_activity as last_list_time,
  -- Purchases
  COALESCE(p.total_purchases, 0) as total_purchases,
  COALESCE(p.total_spent, 0) as total_spent,
  COALESCE(p.collections_bought_from, 0) as collections_bought_from,
  p.last_activity as last_purchase_time,
  -- Sales
  COALESCE(s.total_sales, 0) as total_sales,
  COALESCE(s.total_earned, 0) as total_earned,
  COALESCE(s.collections_sold_from, 0) as collections_sold_from,
  s.last_activity as last_sale_time,
  -- Auctions Started
  COALESCE(aus.total_auctions_started, 0) as total_auctions_started,
  COALESCE(aus.collections_auctioned, 0) as collections_auctioned,
  aus.last_activity as last_auction_start_time,
  -- Auctions Won
  COALESCE(auw.total_auctions_won, 0) as total_auctions_won,
  COALESCE(auw.total_auction_spent, 0) as total_auction_spent,
  auw.last_activity as last_auction_won_time,
  -- Overall Activity
  GREATEST(
    cd.last_activity,
    m.last_activity,
    l.last_activity,
    p.last_activity,
    s.last_activity,
    aus.last_activity,
    auw.last_activity
  ) as last_activity_time
FROM user_wallets uw
LEFT JOIN collections_deployed cd ON LOWER(uw.wallet_address) = cd.wallet_address
LEFT JOIN mints m ON LOWER(uw.wallet_address) = m.wallet_address
LEFT JOIN listings l ON LOWER(uw.wallet_address) = l.wallet_address
LEFT JOIN purchases p ON LOWER(uw.wallet_address) = p.wallet_address
LEFT JOIN sales s ON LOWER(uw.wallet_address) = s.wallet_address
LEFT JOIN auctions_started aus ON LOWER(uw.wallet_address) = aus.wallet_address
LEFT JOIN auctions_won auw ON LOWER(uw.wallet_address) = auw.wallet_address
WHERE (
  cd.total_collections > 0 OR
  m.total_mints > 0 OR
  l.total_listings > 0 OR
  p.total_purchases > 0 OR
  s.total_sales > 0 OR
  aus.total_auctions_started > 0 OR
  auw.total_auctions_won > 0
);

-- Create indexes on the materialized view
-- UNIQUE index is required for CONCURRENT refresh
CREATE UNIQUE INDEX idx_user_tracking_user_id ON user_tracking_analytics(user_id);
CREATE INDEX idx_user_tracking_wallet ON user_tracking_analytics(wallet_address);
CREATE INDEX idx_user_tracking_last_activity ON user_tracking_analytics(last_activity_time DESC);
CREATE INDEX idx_user_tracking_total_collections ON user_tracking_analytics(total_collections_deployed DESC);
CREATE INDEX idx_user_tracking_total_mints ON user_tracking_analytics(total_mints DESC);
CREATE INDEX idx_user_tracking_total_purchases ON user_tracking_analytics(total_purchases DESC);

-- ============================================================================
-- CREATE FUNCTION TO REFRESH MATERIALIZED VIEW
-- ============================================================================

CREATE OR REPLACE FUNCTION refresh_user_tracking_analytics()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  REFRESH MATERIALIZED VIEW CONCURRENTLY user_tracking_analytics;
END;
$$;

COMMENT ON FUNCTION refresh_user_tracking_analytics() IS
'Refreshes the user tracking analytics materialized view. Call this periodically or after bulk operations.';

-- ============================================================================
-- CREATE RPC FUNCTIONS FOR ADMIN QUERIES
-- ============================================================================

-- Get all user tracking data (for admin panel)
CREATE OR REPLACE FUNCTION get_user_tracking_analytics(
  p_limit INTEGER DEFAULT 100,
  p_offset INTEGER DEFAULT 0,
  p_search TEXT DEFAULT NULL,
  p_sort_by TEXT DEFAULT 'last_activity_time',
  p_sort_order TEXT DEFAULT 'DESC'
)
RETURNS TABLE(
  user_id UUID,
  wallet_address TEXT,
  display_name TEXT,
  user_joined_at TIMESTAMP WITH TIME ZONE,
  total_collections_deployed BIGINT,
  deployed_collection_names TEXT[],
  last_deploy_time TIMESTAMP WITH TIME ZONE,
  total_mints BIGINT,
  collections_minted_from BIGINT,
  last_mint_time TIMESTAMP WITH TIME ZONE,
  total_listings BIGINT,
  collections_listed_from BIGINT,
  last_list_time TIMESTAMP WITH TIME ZONE,
  total_purchases BIGINT,
  total_spent NUMERIC,
  collections_bought_from BIGINT,
  last_purchase_time TIMESTAMP WITH TIME ZONE,
  total_sales BIGINT,
  total_earned NUMERIC,
  collections_sold_from BIGINT,
  last_sale_time TIMESTAMP WITH TIME ZONE,
  total_auctions_started BIGINT,
  collections_auctioned BIGINT,
  last_auction_start_time TIMESTAMP WITH TIME ZONE,
  total_auctions_won BIGINT,
  total_auction_spent NUMERIC,
  last_auction_won_time TIMESTAMP WITH TIME ZONE,
  last_activity_time TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY EXECUTE format(
    'SELECT * FROM user_tracking_analytics
     WHERE ($1 IS NULL OR 
            LOWER(wallet_address) LIKE LOWER($1) OR 
            LOWER(display_name) LIKE LOWER($1))
     ORDER BY %I %s
     LIMIT $2 OFFSET $3',
    p_sort_by, p_sort_order
  )
  USING 
    CASE WHEN p_search IS NOT NULL THEN '%' || p_search || '%' ELSE NULL END,
    p_limit,
    p_offset;
END;
$$;

COMMENT ON FUNCTION get_user_tracking_analytics IS
'Admin-only function to get user tracking analytics with search, sorting, and pagination';

-- ============================================================================
-- CREATE TRIGGER TO AUTO-REFRESH VIEW
-- ============================================================================

-- Function to schedule refresh
CREATE OR REPLACE FUNCTION schedule_user_tracking_refresh()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Refresh the view after activities are inserted
  -- Note: In production, you might want to debounce this or use pg_cron
  PERFORM refresh_user_tracking_analytics();
  RETURN NEW;
END;
$$;

-- Note: For performance, consider refreshing via pg_cron instead of trigger
-- CREATE TRIGGER trigger_refresh_user_tracking
-- AFTER INSERT ON activities
-- FOR EACH STATEMENT
-- EXECUTE FUNCTION schedule_user_tracking_refresh();

-- Instead, set up a cron job (if pg_cron is available):
-- SELECT cron.schedule('refresh-user-tracking', '*/5 * * * *', 'SELECT refresh_user_tracking_analytics();');

-- ============================================================================
-- INITIAL REFRESH
-- ============================================================================

-- Refresh the view with current data
SELECT refresh_user_tracking_analytics();

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check view contents:
-- SELECT * FROM user_tracking_analytics LIMIT 10;

-- Test admin function:
-- SELECT * FROM get_user_tracking_analytics(10, 0, NULL, 'last_activity_time', 'DESC');

-- Check total users tracked:
-- SELECT COUNT(*) FROM user_tracking_analytics;
