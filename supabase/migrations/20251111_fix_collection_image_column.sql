-- Fix collection_image column reference in get_collection_statistics
-- The column should be display_image, not collection_image

DROP FUNCTION IF EXISTS public.get_collection_statistics();

CREATE OR REPLACE FUNCTION public.get_collection_statistics()
RETURNS TABLE(
  collection_address text,
  collection_name text,
  collection_image text,
  floor_price numeric,
  price_change_1h numeric,
  price_change_24h numeric,
  price_change_7d numeric,
  price_change_30d numeric,2003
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
      (SELECT cfpc_1h.floor_price 
       FROM collection_floor_price_cache cfpc_1h
       WHERE LOWER(cfpc_1h.collection_address) = LOWER(cfpc.collection_address)
         AND cfpc_1h.timestamp >= NOW() - INTERVAL '1.5 hours' 
         AND cfpc_1h.timestamp <= NOW() - INTERVAL '0.5 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (cfpc_1h.timestamp - (NOW() - INTERVAL '1 hour'))))
       LIMIT 1) as floor_1h_ago,
      -- 24 hours ago
      (SELECT cfpc_24h.floor_price 
       FROM collection_floor_price_cache cfpc_24h
       WHERE LOWER(cfpc_24h.collection_address) = LOWER(cfpc.collection_address)
         AND cfpc_24h.timestamp >= NOW() - INTERVAL '25 hours' 
         AND cfpc_24h.timestamp <= NOW() - INTERVAL '23 hours'
       ORDER BY ABS(EXTRACT(EPOCH FROM (cfpc_24h.timestamp - (NOW() - INTERVAL '24 hours'))))
       LIMIT 1) as floor_24h_ago,
      -- 7 days ago
      (SELECT cfpc_7d.floor_price 
       FROM collection_floor_price_cache cfpc_7d
       WHERE LOWER(cfpc_7d.collection_address) = LOWER(cfpc.collection_address)
         AND cfpc_7d.timestamp >= NOW() - INTERVAL '7.5 days' 
         AND cfpc_7d.timestamp <= NOW() - INTERVAL '6.5 days'
       ORDER BY ABS(EXTRACT(EPOCH FROM (cfpc_7d.timestamp - (NOW() - INTERVAL '7 days'))))
       LIMIT 1) as floor_7d_ago,
      -- 30 days ago
      (SELECT cfpc_30d.floor_price 
       FROM collection_floor_price_cache cfpc_30d
       WHERE LOWER(cfpc_30d.collection_address) = LOWER(cfpc.collection_address)
         AND cfpc_30d.timestamp >= NOW() - INTERVAL '31 days' 
         AND cfpc_30d.timestamp <= NOW() - INTERVAL '29 days'
       ORDER BY ABS(EXTRACT(EPOCH FROM (cfpc_30d.timestamp - (NOW() - INTERVAL '30 days'))))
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

COMMENT ON FUNCTION public.get_collection_statistics() IS 
'Returns comprehensive statistics for verified collections only, including floor prices, price changes over time, volume, and holder counts';
