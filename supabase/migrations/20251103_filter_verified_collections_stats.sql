-- Update get_collection_statistics to only show verified collections
DROP FUNCTION IF EXISTS public.get_collection_statistics();

CREATE OR REPLACE FUNCTION public.get_collection_statistics()
RETURNS TABLE(
  collection_address text,
  collection_name text,
  collection_image text,
  floor_price numeric,
  floor_change_24h numeric,
  floor_change_12h numeric,
  floor_change_3h numeric,
  total_volume numeric,
  volume_24h numeric,
  volume_7d numeric,
  volume_change_24h numeric,
  volume_change_7d numeric,
  total_supply bigint,
  total_holders bigint,
  total_sales bigint,
  listed_count bigint,
  avg_price numeric,
  highest_sale numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH verified_collections AS (
    -- Only include verified collections
    SELECT 
      uc.contract_address,
      uc.contract_name,
      uc.display_image,
      uc.max_supply
    FROM user_contracts uc
    WHERE uc.is_verified = true
  ),
  collection_stats AS (
    SELECT 
      nm.collection_address,
      MIN(nm.price) FILTER (WHERE nm.is_listed = true AND nm.price > 0) as current_floor,
      COUNT(DISTINCT nm.owner_address) as unique_holders,
      COUNT(*) as total_nfts,
      COUNT(*) FILTER (WHERE nm.is_listed = true) as listed_nfts,
      AVG(nm.price) FILTER (WHERE nm.price > 0) as avg_price_val,
      MAX(nm.price) as max_price
    FROM nft_metadata nm
    -- Join with verified collections to filter early
    INNER JOIN verified_collections vc ON LOWER(nm.collection_address) = LOWER(vc.contract_address)
    GROUP BY nm.collection_address
  ),
  historical_floors AS (
    SELECT 
      cfpc.collection_address,
      -- Get floor price from 24 hours ago
      (SELECT floor_price 
       FROM collection_floor_price_cache 
       WHERE collection_address = cfpc.collection_address 
         AND recorded_at >= NOW() - INTERVAL '25 hours' 
         AND recorded_at <= NOW() - INTERVAL '23 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (recorded_at - (NOW() - INTERVAL '24 hours'))))
       LIMIT 1) as floor_24h_ago,
      -- Get floor price from 12 hours ago
      (SELECT floor_price 
       FROM collection_floor_price_cache 
       WHERE collection_address = cfpc.collection_address 
         AND recorded_at >= NOW() - INTERVAL '13 hours' 
         AND recorded_at <= NOW() - INTERVAL '11 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (recorded_at - (NOW() - INTERVAL '12 hours'))))
       LIMIT 1) as floor_12h_ago,
      -- Get floor price from 3 hours ago
      (SELECT floor_price 
       FROM collection_floor_price_cache 
       WHERE collection_address = cfpc.collection_address 
         AND recorded_at >= NOW() - INTERVAL '4 hours' 
         AND recorded_at <= NOW() - INTERVAL '2 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (recorded_at - (NOW() - INTERVAL '3 hours'))))
       LIMIT 1) as floor_3h_ago
    FROM (SELECT DISTINCT collection_address FROM collection_floor_price_cache) cfpc
    -- Only get historical data for verified collections
    WHERE EXISTS (
      SELECT 1 FROM verified_collections vc 
      WHERE LOWER(vc.contract_address) = LOWER(cfpc.collection_address)
    )
  ),
  volume_stats AS (
    SELECT 
      a.collection_address,
      COUNT(*) FILTER (WHERE a.activity_type IN ('sale', 'purchase')) as total_sales_count,
      SUM(a.price) FILTER (WHERE a.activity_type IN ('sale', 'purchase')) as total_vol,
      SUM(a.price) FILTER (WHERE a.activity_type IN ('sale', 'purchase') AND a.created_at >= NOW() - INTERVAL '24 hours') as vol_24h,
      SUM(a.price) FILTER (WHERE a.activity_type IN ('sale', 'purchase') AND a.created_at >= NOW() - INTERVAL '7 days') as vol_7d,
      SUM(a.price) FILTER (WHERE a.activity_type IN ('sale', 'purchase') AND a.created_at >= NOW() - INTERVAL '48 hours' AND a.created_at < NOW() - INTERVAL '24 hours') as vol_24h_prev,
      SUM(a.price) FILTER (WHERE a.activity_type IN ('sale', 'purchase') AND a.created_at >= NOW() - INTERVAL '14 days' AND a.created_at < NOW() - INTERVAL '7 days') as vol_7d_prev
    FROM activities a
    -- Only get volume for verified collections
    INNER JOIN verified_collections vc ON LOWER(a.collection_address) = LOWER(vc.contract_address)
    WHERE a.collection_address IS NOT NULL
    GROUP BY a.collection_address
  )
  SELECT 
    cs.collection_address,
    COALESCE(vc.contract_name, 'Unknown Collection') as collection_name,
    vc.display_image as collection_image,
    COALESCE(cs.current_floor, 0) as floor_price,
    -- Calculate floor price changes using cached data
    CASE 
      WHEN hf.floor_24h_ago > 0 AND cs.current_floor > 0 THEN 
        ((cs.current_floor - hf.floor_24h_ago) / hf.floor_24h_ago * 100)
      ELSE 0
    END as floor_change_24h,
    CASE 
      WHEN hf.floor_12h_ago > 0 AND cs.current_floor > 0 THEN 
        ((cs.current_floor - hf.floor_12h_ago) / hf.floor_12h_ago * 100)
      ELSE 0
    END as floor_change_12h,
    CASE 
      WHEN hf.floor_3h_ago > 0 AND cs.current_floor > 0 THEN 
        ((cs.current_floor - hf.floor_3h_ago) / hf.floor_3h_ago * 100)
      ELSE 0
    END as floor_change_3h,
    COALESCE(vs.total_vol, 0) as total_volume,
    COALESCE(vs.vol_24h, 0) as volume_24h,
    COALESCE(vs.vol_7d, 0) as volume_7d,
    -- Calculate 24h volume change
    CASE 
      WHEN vs.vol_24h_prev > 0 THEN 
        ((vs.vol_24h - vs.vol_24h_prev) / vs.vol_24h_prev * 100)
      ELSE 0
    END as volume_change_24h,
    -- Calculate 7d volume change
    CASE 
      WHEN vs.vol_7d_prev > 0 THEN 
        ((vs.vol_7d - vs.vol_7d_prev) / vs.vol_7d_prev * 100)
      ELSE 0
    END as volume_change_7d,
    COALESCE(vc.max_supply, cs.total_nfts) as total_supply,
    cs.unique_holders as total_holders,
    COALESCE(vs.total_sales_count, 0) as total_sales,
    cs.listed_nfts as listed_count,
    COALESCE(cs.avg_price_val, 0) as avg_price,
    COALESCE(cs.max_price, 0) as highest_sale
  FROM collection_stats cs
  -- Inner join to only include verified collections
  INNER JOIN verified_collections vc ON LOWER(cs.collection_address) = LOWER(vc.contract_address)
  LEFT JOIN historical_floors hf ON cs.collection_address = hf.collection_address
  LEFT JOIN volume_stats vs ON cs.collection_address = vs.collection_address
  WHERE cs.current_floor > 0
    AND cs.unique_holders > 0
  ORDER BY COALESCE(vs.vol_24h, 0) DESC
  LIMIT 50;
END;
$function$;

-- Add comment explaining the change
COMMENT ON FUNCTION public.get_collection_statistics() IS 
'Returns statistics only for verified collections to ensure data quality and prevent spam collections from appearing in statistics tables';
