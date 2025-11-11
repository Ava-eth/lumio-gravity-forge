-- Replace 1-minute price change with 1-hour price change
-- This is more professional and practical for a marketplace

-- Drop the existing function first
DROP FUNCTION IF EXISTS get_collection_price_changes();

-- Recreate with 1-hour instead of 1-minute
CREATE OR REPLACE FUNCTION get_collection_price_changes()
RETURNS TABLE (
  collection_address TEXT,
  price_change_1h NUMERIC,
  price_change_24h NUMERIC,
  price_change_7d NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  WITH collection_addresses AS (
    SELECT DISTINCT uc.contract_address
    FROM user_contracts uc
    WHERE uc.contract_address IS NOT NULL
  ),
  current_prices AS (
    SELECT 
      ca.contract_address,
      cfpc_current.floor_price as current_floor_price
    FROM collection_addresses ca
    LEFT JOIN LATERAL (
      SELECT floor_price
      FROM collection_floor_price_cache
      WHERE collection_floor_price_cache.collection_address = ca.contract_address
      ORDER BY created_at DESC
      LIMIT 1
    ) cfpc_current ON true
  ),
  price_1h_ago AS (
    SELECT 
      ca.contract_address,
      cfpc_1h.floor_price as floor_price_1h_ago
    FROM collection_addresses ca
    LEFT JOIN LATERAL (
      SELECT floor_price, created_at
      FROM collection_floor_price_cache
      WHERE collection_floor_price_cache.collection_address = ca.contract_address
        AND created_at <= NOW() - INTERVAL '30 minutes'
        AND created_at >= NOW() - INTERVAL '90 minutes'
      ORDER BY ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '1 hour'))))
      LIMIT 1
    ) cfpc_1h ON true
  ),
  price_24h_ago AS (
    SELECT 
      ca.contract_address,
      cfpc_24h.floor_price as floor_price_24h_ago
    FROM collection_addresses ca
    LEFT JOIN LATERAL (
      SELECT floor_price, created_at
      FROM collection_floor_price_cache
      WHERE collection_floor_price_cache.collection_address = ca.contract_address
        AND created_at <= NOW() - INTERVAL '20 hours'
        AND created_at >= NOW() - INTERVAL '28 hours'
      ORDER BY ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '24 hours'))))
      LIMIT 1
    ) cfpc_24h ON true
  ),
  price_7d_ago AS (
    SELECT 
      ca.contract_address,
      cfpc_7d.floor_price as floor_price_7d_ago
    FROM collection_addresses ca
    LEFT JOIN LATERAL (
      SELECT floor_price, created_at
      FROM collection_floor_price_cache
      WHERE collection_floor_price_cache.collection_address = ca.contract_address
        AND created_at <= NOW() - INTERVAL '6 days'
        AND created_at >= NOW() - INTERVAL '8 days'
      ORDER BY ABS(EXTRACT(EPOCH FROM (created_at - (NOW() - INTERVAL '7 days'))))
      LIMIT 1
    ) cfpc_7d ON true
  )
  SELECT 
    cp.contract_address::TEXT,
    COALESCE(
      CASE 
        WHEN p1h.floor_price_1h_ago > 0 AND cp.current_floor_price > 0
        THEN ((cp.current_floor_price - p1h.floor_price_1h_ago) / p1h.floor_price_1h_ago * 100)
        ELSE 0
      END, 
      0
    )::NUMERIC as price_change_1h,
    COALESCE(
      CASE 
        WHEN p24h.floor_price_24h_ago > 0 AND cp.current_floor_price > 0
        THEN ((cp.current_floor_price - p24h.floor_price_24h_ago) / p24h.floor_price_24h_ago * 100)
        ELSE 0
      END, 
      0
    )::NUMERIC as price_change_24h,
    COALESCE(
      CASE 
        WHEN p7d.floor_price_7d_ago > 0 AND cp.current_floor_price > 0
        THEN ((cp.current_floor_price - p7d.floor_price_7d_ago) / p7d.floor_price_7d_ago * 100)
        ELSE 0
      END, 
      0
    )::NUMERIC as price_change_7d
  FROM current_prices cp
  LEFT JOIN price_1h_ago p1h ON cp.contract_address = p1h.contract_address
  LEFT JOIN price_24h_ago p24h ON cp.contract_address = p24h.contract_address
  LEFT JOIN price_7d_ago p7d ON cp.contract_address = p7d.contract_address;
END;
$$ LANGUAGE plpgsql STABLE;
