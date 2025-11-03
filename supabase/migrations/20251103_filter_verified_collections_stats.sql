-- ============================================================================
-- COLLECTION STATISTICS - VERIFIED COLLECTIONS ONLY
-- ============================================================================
-- This migration creates an optimized statistics system that:
-- 1. Shows only verified collections
-- 2. Tracks floor price changes (1h, 24h, 7d, 30d)
-- 3. Updates in real-time via triggers
-- 4. Calculates total volume from all sales
-- ============================================================================

-- Drop existing function
DROP FUNCTION IF EXISTS public.get_collection_statistics();

-- Create simplified statistics function
CREATE OR REPLACE FUNCTION public.get_collection_statistics()
RETURNS TABLE(
  collection_address text,
  collection_name text,
  collection_image text,
  floor_price numeric,
  price_change_1h numeric,
  price_change_24h numeric,
  price_change_7d numeric,
  price_change_30d numeric,
  total_volume numeric,
  total_supply bigint,
  total_holders bigint,
  listed_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH verified_collections AS (
    -- Only verified collections
    SELECT 
      uc.contract_address,
      uc.contract_name,
      uc.display_image,
      uc.max_supply
    FROM user_contracts uc
    WHERE uc.is_verified = true
  ),
  current_stats AS (
    -- Current floor price and holder stats
    SELECT 
      nm.collection_address,
      MIN(nm.price) FILTER (WHERE nm.is_listed = true AND nm.price > 0) as current_floor,
      COUNT(DISTINCT nm.owner_address) as unique_holders,
      COUNT(*) as total_nfts,
      COUNT(*) FILTER (WHERE nm.is_listed = true) as listed_nfts
    FROM nft_metadata nm
    INNER JOIN verified_collections vc ON LOWER(nm.collection_address) = LOWER(vc.contract_address)
    GROUP BY nm.collection_address
  ),
  historical_floors AS (
    -- Get floor prices at different time intervals
    SELECT 
      cfpc.collection_address,
      -- 1 hour ago
      (SELECT floor_price 
       FROM collection_floor_price_cache 
       WHERE LOWER(collection_address) = LOWER(cfpc.collection_address)
         AND recorded_at >= NOW() - INTERVAL '1.5 hours' 
         AND recorded_at <= NOW() - INTERVAL '0.5 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (recorded_at - (NOW() - INTERVAL '1 hour'))))
       LIMIT 1) as floor_1h_ago,
      -- 24 hours ago
      (SELECT floor_price 
       FROM collection_floor_price_cache 
       WHERE LOWER(collection_address) = LOWER(cfpc.collection_address)
         AND recorded_at >= NOW() - INTERVAL '25 hours' 
         AND recorded_at <= NOW() - INTERVAL '23 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (recorded_at - (NOW() - INTERVAL '24 hours'))))
       LIMIT 1) as floor_24h_ago,
      -- 7 days ago
      (SELECT floor_price 
       FROM collection_floor_price_cache 
       WHERE LOWER(collection_address) = LOWER(cfpc.collection_address)
         AND recorded_at >= NOW() - INTERVAL '7.5 days' 
         AND recorded_at <= NOW() - INTERVAL '6.5 days'
       ORDER BY ABS(EXTRACT(EPOCH FROM (recorded_at - (NOW() - INTERVAL '7 days'))))
       LIMIT 1) as floor_7d_ago,
      -- 30 days ago
      (SELECT floor_price 
       FROM collection_floor_price_cache 
       WHERE LOWER(collection_address) = LOWER(cfpc.collection_address)
         AND recorded_at >= NOW() - INTERVAL '31 days' 
         AND recorded_at <= NOW() - INTERVAL '29 days'
       ORDER BY ABS(EXTRACT(EPOCH FROM (recorded_at - (NOW() - INTERVAL '30 days'))))
       LIMIT 1) as floor_30d_ago
    FROM (SELECT DISTINCT collection_address FROM collection_floor_price_cache) cfpc
    WHERE EXISTS (
      SELECT 1 FROM verified_collections vc 
      WHERE LOWER(vc.contract_address) = LOWER(cfpc.collection_address)
    )
  ),
  volume_stats AS (
    -- Total accumulated volume from all sales
    SELECT 
      a.collection_address,
      COALESCE(SUM(a.price) FILTER (WHERE a.activity_type IN ('sale', 'purchase', 'auction_completed')), 0) as total_vol
    FROM activities a
    INNER JOIN verified_collections vc ON LOWER(a.collection_address) = LOWER(vc.contract_address)
    WHERE a.collection_address IS NOT NULL
    GROUP BY a.collection_address
  )
  SELECT 
    cs.collection_address,
    COALESCE(vc.contract_name, 'Unknown Collection') as collection_name,
    vc.display_image as collection_image,
    COALESCE(cs.current_floor, 0) as floor_price,
    -- Calculate price changes
    CASE 
      WHEN hf.floor_1h_ago > 0 AND cs.current_floor > 0 THEN 
        ROUND(((cs.current_floor - hf.floor_1h_ago) / hf.floor_1h_ago * 100)::numeric, 2)
      ELSE 0
    END as price_change_1h,
    CASE 
      WHEN hf.floor_24h_ago > 0 AND cs.current_floor > 0 THEN 
        ROUND(((cs.current_floor - hf.floor_24h_ago) / hf.floor_24h_ago * 100)::numeric, 2)
      ELSE 0
    END as price_change_24h,
    CASE 
      WHEN hf.floor_7d_ago > 0 AND cs.current_floor > 0 THEN 
        ROUND(((cs.current_floor - hf.floor_7d_ago) / hf.floor_7d_ago * 100)::numeric, 2)
      ELSE 0
    END as price_change_7d,
    CASE 
      WHEN hf.floor_30d_ago > 0 AND cs.current_floor > 0 THEN 
        ROUND(((cs.current_floor - hf.floor_30d_ago) / hf.floor_30d_ago * 100)::numeric, 2)
      ELSE 0
    END as price_change_30d,
    COALESCE(vs.total_vol, 0) as total_volume,
    COALESCE(vc.max_supply, cs.total_nfts) as total_supply,
    cs.unique_holders as total_holders,
    cs.listed_nfts as listed_count
  FROM current_stats cs
  INNER JOIN verified_collections vc ON LOWER(cs.collection_address) = LOWER(vc.contract_address)
  LEFT JOIN historical_floors hf ON LOWER(cs.collection_address) = LOWER(hf.collection_address)
  LEFT JOIN volume_stats vs ON LOWER(cs.collection_address) = LOWER(vs.collection_address)
  WHERE cs.current_floor > 0
    AND cs.unique_holders > 0
  ORDER BY COALESCE(vs.total_vol, 0) DESC
  LIMIT 50;
END;
$function$;

-- ============================================================================
-- TRIGGER: Auto-update floor price on listing changes
-- ============================================================================
CREATE OR REPLACE FUNCTION update_floor_price_on_listing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_floor_price NUMERIC;
  is_verified BOOLEAN;
BEGIN
  -- Only proceed if this is a relevant change
  IF TG_OP = 'UPDATE' THEN
    -- Skip if neither is_listed nor price changed
    IF (OLD.is_listed = NEW.is_listed AND OLD.price = NEW.price) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Check if collection is verified
  SELECT is_verified INTO is_verified
  FROM user_contracts
  WHERE LOWER(contract_address) = LOWER(COALESCE(NEW.collection_address, OLD.collection_address))
  LIMIT 1;

  IF NOT COALESCE(is_verified, false) THEN
    RETURN NEW;
  END IF;

  -- Calculate new floor price
  SELECT MIN(price) INTO new_floor_price
  FROM nft_metadata
  WHERE LOWER(collection_address) = LOWER(COALESCE(NEW.collection_address, OLD.collection_address))
    AND is_listed = true
    AND price > 0;

  -- Insert floor price snapshot
  IF new_floor_price IS NOT NULL THEN
    INSERT INTO collection_floor_price_cache (collection_address, floor_price, recorded_at)
    VALUES (
      COALESCE(NEW.collection_address, OLD.collection_address),
      new_floor_price,
      NOW()
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Drop existing trigger if exists
DROP TRIGGER IF EXISTS trigger_update_floor_price_on_listing ON nft_metadata;

-- Create trigger for real-time floor price updates
CREATE TRIGGER trigger_update_floor_price_on_listing
  AFTER INSERT OR UPDATE OF is_listed, price
  ON nft_metadata
  FOR EACH ROW
  EXECUTE FUNCTION update_floor_price_on_listing();

-- ============================================================================
-- SCHEDULED JOB: Hourly floor price snapshots
-- ============================================================================
-- Note: This function should be called by a cron job or pg_cron extension
CREATE OR REPLACE FUNCTION snapshot_floor_prices()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO collection_floor_price_cache (collection_address, floor_price, recorded_at)
  SELECT 
    nm.collection_address,
    MIN(nm.price) as floor_price,
    NOW() as recorded_at
  FROM nft_metadata nm
  INNER JOIN user_contracts uc ON LOWER(nm.collection_address) = LOWER(uc.contract_address)
  WHERE uc.is_verified = true
    AND nm.is_listed = true
    AND nm.price > 0
  GROUP BY nm.collection_address
  HAVING MIN(nm.price) > 0;
  
  -- Clean up old snapshots (keep only last 31 days for 30d calculations)
  DELETE FROM collection_floor_price_cache
  WHERE recorded_at < NOW() - INTERVAL '31 days';
END;
$$;

-- ============================================================================
-- COMMENTS
-- ============================================================================
COMMENT ON FUNCTION public.get_collection_statistics() IS 
'Returns statistics only for verified collections with real-time floor price tracking (1h, 24h, 7d, 30d changes) and total accumulated volume';

COMMENT ON FUNCTION update_floor_price_on_listing() IS
'Trigger function that updates floor price cache whenever an NFT is listed, unlisted, or price changes';

COMMENT ON FUNCTION snapshot_floor_prices() IS
'Creates hourly snapshots of floor prices for all verified collections. Should be run via cron job every hour';

