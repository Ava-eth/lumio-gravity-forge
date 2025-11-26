-- Fix ambiguous column reference in get_external_collection_stats
DROP FUNCTION IF EXISTS get_external_collection_stats(TEXT);

CREATE OR REPLACE FUNCTION get_external_collection_stats(p_collection_address TEXT)
RETURNS TABLE (
  collection_address TEXT,
  total_listed BIGINT,
  floor_price DECIMAL(20, 8),
  total_volume DECIMAL(20, 8),
  avg_price DECIMAL(20, 8)
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p_collection_address AS collection_address,
    COUNT(*) FILTER (WHERE is_active = true) as total_listed,
    MIN(price) FILTER (WHERE is_active = true AND listing_type = 'fixed') as floor_price,
    SUM(price) FILTER (WHERE listing_status = 'sold') as total_volume,
    AVG(price) FILTER (WHERE is_active = true) as avg_price
  FROM external_marketplace_items
  WHERE external_marketplace_items.collection_address = p_collection_address;
END;
$$;
