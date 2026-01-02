-- Drop the unused collection_floor_price_cache table
-- This table is not being used - floor prices come directly from active marketplace listings

-- Drop cron job if it exists
SELECT cron.unschedule('cache-floor-prices') WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'cache-floor-prices'
);

-- Drop function if it exists
DROP FUNCTION IF EXISTS cache_floor_prices();

-- Drop the table
DROP TABLE IF EXISTS public.collection_floor_price_cache;

-- Drop related migration file references in functions that used this table
-- (Functions will be updated in separate code changes)
