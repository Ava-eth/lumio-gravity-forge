-- Create function to cache current floor prices for all collections
CREATE OR REPLACE FUNCTION public.cache_floor_prices()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- Insert current floor prices for all collections
  INSERT INTO collection_floor_price_cache (collection_address, floor_price, recorded_at)
  SELECT 
    nm.collection_address,
    MIN(nm.price) as floor_price,
    NOW() as recorded_at
  FROM nft_metadata nm
  WHERE nm.is_listed = true 
    AND nm.price > 0
  GROUP BY nm.collection_address
  HAVING MIN(nm.price) > 0;
  
  -- Clean up old data (keep last 30 days)
  DELETE FROM collection_floor_price_cache
  WHERE recorded_at < NOW() - INTERVAL '30 days';
  
END;
$function$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.cache_floor_prices() TO authenticated;

COMMENT ON FUNCTION public.cache_floor_prices() IS 'Caches current floor prices for all collections. Should be called periodically (e.g., hourly) to track floor price trends.';
