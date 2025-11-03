-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Grant usage to postgres role
GRANT USAGE ON SCHEMA cron TO postgres;

-- Schedule hourly floor price snapshots
-- Runs at minute 0 of every hour (e.g., 1:00, 2:00, 3:00, etc.)
SELECT cron.schedule(
  'hourly-floor-price-snapshots',  -- Job name
  '0 * * * *',                      -- Cron expression: every hour at minute 0
  $$ SELECT snapshot_floor_prices(); $$
);

-- Optional: Check if the job was created
SELECT * FROM cron.job WHERE jobname = 'hourly-floor-price-snapshots';

-- Optional: Manually run it once to test
SELECT snapshot_floor_prices();
