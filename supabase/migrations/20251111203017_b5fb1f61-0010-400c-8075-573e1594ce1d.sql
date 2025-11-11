-- Fix the ambiguous column reference in get_collection_statistics function
-- The issue is that collection_address appears in multiple tables in the query

DROP FUNCTION IF EXISTS get_collection_statistics();

CREATE OR REPLACE FUNCTION get_collection_statistics()
RETURNS TABLE (
  collection_address TEXT,
  collection_name TEXT,
  collection_image TEXT,
  floor_price NUMERIC,
  price_change_1h NUMERIC,
  price_change_24h NUMERIC,
  price_change_7d NUMERIC,
  price_change_30d NUMERIC,
  total_volume NUMERIC,
  total_supply BIGINT,
  total_holders INTEGER,
  listed_count BIGINT,
  is_verified BOOLEAN
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  WITH verified_collections AS (
    SELECT DISTINCT uc.contract_address
    FROM user_contracts uc
    WHERE uc.is_verified = true
  ),
  latest_floor_prices AS (
    SELECT DISTINCT ON (fp.collection_address)
      fp.collection_address,
      fp.floor_price,
      fp.timestamp
    FROM collection_floor_price_cache fp
    ORDER BY fp.collection_address, fp.timestamp DESC
  ),
  price_1h_ago AS (
    SELECT DISTINCT ON (fp.collection_address)
      fp.collection_address,
      fp.floor_price as price_1h
    FROM collection_floor_price_cache fp
    WHERE fp.timestamp <= NOW() - INTERVAL '1 hour'
    ORDER BY fp.collection_address, fp.timestamp DESC
  ),
  price_24h_ago AS (
    SELECT DISTINCT ON (fp.collection_address)
      fp.collection_address,
      fp.floor_price as price_24h
    FROM collection_floor_price_cache fp
    WHERE fp.timestamp <= NOW() - INTERVAL '24 hours'
    ORDER BY fp.collection_address, fp.timestamp DESC
  ),
  price_7d_ago AS (
    SELECT DISTINCT ON (fp.collection_address)
      fp.collection_address,
      fp.floor_price as price_7d
    FROM collection_floor_price_cache fp
    WHERE fp.timestamp <= NOW() - INTERVAL '7 days'
    ORDER BY fp.collection_address, fp.timestamp DESC
  ),
  price_30d_ago AS (
    SELECT DISTINCT ON (fp.collection_address)
      fp.collection_address,
      fp.floor_price as price_30d
    FROM collection_floor_price_cache fp
    WHERE fp.timestamp <= NOW() - INTERVAL '30 days'
    ORDER BY fp.collection_address, fp.timestamp DESC
  )
  SELECT 
    uc.contract_address as collection_address,
    COALESCE(uc.contract_name, 'Unknown Collection') as collection_name,
    COALESCE(uc.collection_image, '') as collection_image,
    COALESCE(lfp.floor_price, 0) as floor_price,
    CASE 
      WHEN p1h.price_1h > 0 AND lfp.floor_price > 0 
      THEN ((lfp.floor_price - p1h.price_1h) / p1h.price_1h * 100)
      ELSE 0 
    END as price_change_1h,
    CASE 
      WHEN p24h.price_24h > 0 AND lfp.floor_price > 0 
      THEN ((lfp.floor_price - p24h.price_24h) / p24h.price_24h * 100)
      ELSE 0 
    END as price_change_24h,
    CASE 
      WHEN p7d.price_7d > 0 AND lfp.floor_price > 0 
      THEN ((lfp.floor_price - p7d.price_7d) / p7d.price_7d * 100)
      ELSE 0 
    END as price_change_7d,
    CASE 
      WHEN p30d.price_30d > 0 AND lfp.floor_price > 0 
      THEN ((lfp.floor_price - p30d.price_30d) / p30d.price_30d * 100)
      ELSE 0 
    END as price_change_30d,
    COALESCE(uc.total_volume, 0) as total_volume,
    COALESCE(uc.total_supply, 0) as total_supply,
    COALESCE(uc.unique_holders, 0) as total_holders,
    COALESCE(uc.listed_count, 0) as listed_count,
    COALESCE(vc.contract_address IS NOT NULL, false) as is_verified
  FROM user_contracts uc
  LEFT JOIN verified_collections vc ON vc.contract_address = uc.contract_address
  LEFT JOIN latest_floor_prices lfp ON lfp.collection_address = uc.contract_address
  LEFT JOIN price_1h_ago p1h ON p1h.collection_address = uc.contract_address
  LEFT JOIN price_24h_ago p24h ON p24h.collection_address = uc.contract_address
  LEFT JOIN price_7d_ago p7d ON p7d.collection_address = uc.contract_address
  LEFT JOIN price_30d_ago p30d ON p30d.collection_address = uc.contract_address
  WHERE uc.contract_address IS NOT NULL
  ORDER BY 
    COALESCE(lfp.floor_price, 0) DESC,
    COALESCE(uc.total_supply, 0) DESC
  LIMIT 100;
END;
$$;