-- Add 1-minute timeframe to price changes function for testing

CREATE OR REPLACE FUNCTION public.get_collection_price_changes()
RETURNS TABLE(
  collection_address text,
  price_change_1m numeric,
  price_change_24h numeric,
  price_change_7d numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN QUERY
  WITH latest_prices AS (
    -- Get the most recent floor price for each collection
    SELECT DISTINCT ON (cfpc.collection_address)
      cfpc.collection_address,
      cfpc.floor_price as current_price
    FROM collection_floor_price_cache cfpc
    ORDER BY cfpc.collection_address, cfpc.timestamp DESC
  ),
  price_1m_ago AS (
    -- Get floor price from ~1 minute ago
    SELECT DISTINCT ON (cfpc.collection_address)
      cfpc.collection_address,
      cfpc.floor_price
    FROM collection_floor_price_cache cfpc
    WHERE cfpc.timestamp >= NOW() - INTERVAL '2 minutes'
      AND cfpc.timestamp <= NOW() - INTERVAL '30 seconds'
    ORDER BY cfpc.collection_address, ABS(EXTRACT(EPOCH FROM (cfpc.timestamp - (NOW() - INTERVAL '1 minute'))))
  ),
  price_24h_ago AS (
    -- Get floor price from ~24 hours ago
    SELECT DISTINCT ON (cfpc.collection_address)
      cfpc.collection_address,
      cfpc.floor_price
    FROM collection_floor_price_cache cfpc
    WHERE cfpc.timestamp >= NOW() - INTERVAL '25 hours'
      AND cfpc.timestamp <= NOW() - INTERVAL '23 hours'
    ORDER BY cfpc.collection_address, ABS(EXTRACT(EPOCH FROM (cfpc.timestamp - (NOW() - INTERVAL '24 hours'))))
  ),
  price_7d_ago AS (
    -- Get floor price from ~7 days ago
    SELECT DISTINCT ON (cfpc.collection_address)
      cfpc.collection_address,
      cfpc.floor_price
    FROM collection_floor_price_cache cfpc
    WHERE cfpc.timestamp >= NOW() - INTERVAL '7.5 days'
      AND cfpc.timestamp <= NOW() - INTERVAL '6.5 days'
    ORDER BY cfpc.collection_address, ABS(EXTRACT(EPOCH FROM (cfpc.timestamp - (NOW() - INTERVAL '7 days'))))
  )
  SELECT 
    lp.collection_address,
    -- 1 minute price change
    CASE 
      WHEN p1m.floor_price > 0 AND lp.current_price > 0 THEN 
        ROUND(((lp.current_price - p1m.floor_price) / p1m.floor_price * 100)::numeric, 1)
      ELSE 0
    END as price_change_1m,
    -- 24h price change
    CASE 
      WHEN p24.floor_price > 0 AND lp.current_price > 0 THEN 
        ROUND(((lp.current_price - p24.floor_price) / p24.floor_price * 100)::numeric, 1)
      ELSE 0
    END as price_change_24h,
    -- 7d price change
    CASE 
      WHEN p7.floor_price > 0 AND lp.current_price > 0 THEN 
        ROUND(((lp.current_price - p7.floor_price) / p7.floor_price * 100)::numeric, 1)
      ELSE 0
    END as price_change_7d
  FROM latest_prices lp
  LEFT JOIN price_1m_ago p1m ON LOWER(lp.collection_address) = LOWER(p1m.collection_address)
  LEFT JOIN price_24h_ago p24 ON LOWER(lp.collection_address) = LOWER(p24.collection_address)
  LEFT JOIN price_7d_ago p7 ON LOWER(lp.collection_address) = LOWER(p7.collection_address);
END;
$function$;

COMMENT ON FUNCTION public.get_collection_price_changes() IS 
'Fast lightweight function to get price changes for collections. Returns 1m, 24h and 7d percentage changes. 1m is for testing purposes.';
