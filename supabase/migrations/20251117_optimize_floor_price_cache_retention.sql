-- Optimize floor price cache to keep only necessary data points
-- Instead of storing all hourly snapshots, keep only: current, 1h, 24h, 3d, 7d

-- Function to clean up old floor price entries
-- Keeps only the 5 most strategically important data points per collection
CREATE OR REPLACE FUNCTION cleanup_floor_price_cache()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- For each collection, keep only:
  -- 1. Most recent (current)
  -- 2. Closest to 1 hour ago (for 1h comparison)
  -- 3. Closest to 24 hours ago (for 24h comparison) 
  -- 4. Closest to 3 days ago (for 3d trend)
  -- 5. Closest to 7 days ago (for 7d trend)
  
  DELETE FROM collection_floor_price_cache
  WHERE id NOT IN (
    -- For each collection, get IDs of the 5 data points we want to keep
    SELECT id FROM (
      -- Most recent entry (current price)
      (
        SELECT DISTINCT ON (collection_address)
          id,
          collection_address,
          created_at,
          1 as priority
        FROM collection_floor_price_cache
        ORDER BY collection_address, created_at DESC
      )
      
      UNION ALL
      
      -- Closest to 1 hour ago
      (
        SELECT DISTINCT ON (collection_address)
          id,
          collection_address,
          created_at,
          2 as priority
        FROM collection_floor_price_cache
        WHERE created_at <= NOW() - INTERVAL '30 minutes'
          AND created_at >= NOW() - INTERVAL '90 minutes'
        ORDER BY collection_address, ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '1 hour'))))
      )
      
      UNION ALL
      
      -- Closest to 24 hours ago
      (
        SELECT DISTINCT ON (collection_address)
          id,
          collection_address,
          created_at,
          3 as priority
        FROM collection_floor_price_cache
        WHERE created_at <= NOW() - INTERVAL '20 hours'
          AND created_at >= NOW() - INTERVAL '28 hours'
        ORDER BY collection_address, ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '24 hours'))))
      )
      
      UNION ALL
      
      -- Closest to 3 days ago
      (
        SELECT DISTINCT ON (collection_address)
          id,
          collection_address,
          created_at,
          4 as priority
        FROM collection_floor_price_cache
        WHERE created_at <= NOW() - INTERVAL '2.5 days'
          AND created_at >= NOW() - INTERVAL '3.5 days'
        ORDER BY collection_address, ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '3 days'))))
      )
      
      UNION ALL
      
      -- Closest to 7 days ago
      (
        SELECT DISTINCT ON (collection_address)
          id,
          collection_address,
          created_at,
          5 as priority
        FROM collection_floor_price_cache
        WHERE created_at <= NOW() - INTERVAL '6 days'
          AND created_at >= NOW() - INTERVAL '8 days'
        ORDER BY collection_address, ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '7 days'))))
      )
    ) AS keeper_ids
  );
  
  -- Log the cleanup (optional, for monitoring)
  RAISE NOTICE 'Floor price cache cleaned. Kept 5 strategic data points per collection.';
END;
$$;

-- Update the cache_floor_prices function to automatically cleanup after inserting new data
CREATE OR REPLACE FUNCTION cache_floor_prices()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert new floor price entries from nft_metadata
  INSERT INTO collection_floor_price_cache (collection_address, floor_price, timestamp)
  SELECT 
    collection_address,
    MIN(price) as floor_price,
    NOW() as timestamp
  FROM nft_metadata
  WHERE is_listed = true
    AND price > 0
  GROUP BY collection_address;
  
  -- Immediately cleanup old entries to maintain only 5 data points per collection
  PERFORM cleanup_floor_price_cache();
  
  RAISE NOTICE 'Floor prices cached and old entries cleaned up.';
END;
$$;

-- Run initial cleanup to remove excess historical data
SELECT cleanup_floor_price_cache();

-- Add comment for documentation
COMMENT ON FUNCTION cleanup_floor_price_cache() IS 
'Maintains floor price cache by keeping only 5 strategic data points per collection: current, 1h ago, 24h ago, 3d ago, 7d ago. Runs automatically after each hourly price update.';

COMMENT ON FUNCTION cache_floor_prices() IS 
'Hourly cron job that caches floor prices from active listings and automatically cleans up old entries to maintain optimal storage.';
