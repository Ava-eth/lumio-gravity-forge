-- Create indexer_state table to track processed blocks
CREATE TABLE IF NOT EXISTS indexer_state (
  indexer_name TEXT PRIMARY KEY,
  last_processed_block TEXT NOT NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS (but allow service role to bypass)
ALTER TABLE indexer_state ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read indexer state
CREATE POLICY "Allow read access to indexer state"
  ON indexer_state
  FOR SELECT
  TO authenticated
  USING (true);

-- Only service role can write (cron jobs)
CREATE POLICY "Service role can manage indexer state"
  ON indexer_state
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_indexer_state_name ON indexer_state(indexer_name);

-- Initialize state for nft_mints indexer (will be updated by first run)
INSERT INTO indexer_state (indexer_name, last_processed_block, last_updated)
VALUES ('nft_mints', '0', NOW())
ON CONFLICT (indexer_name) DO NOTHING;

-- Create pg_cron extension if not exists (requires superuser, may need manual setup)
-- Note: On Supabase cloud, cron jobs are configured via Dashboard > Database > Cron Jobs
-- This is just documentation of what needs to be set up

-- MANUAL STEP: Add this cron job in Supabase Dashboard > Database > Cron Jobs:
-- Job name: index-nft-mints
-- Schedule: */5 * * * * (every 5 minutes)
-- Command: SELECT net.http_post(
--   url:='https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/index-nft-mints',
--   headers:='{"Content-Type": "application/json", "Authorization": "Bearer ' || current_setting('app.settings.service_role_key') || '"}'::jsonb
-- ) as request_id;

-- Create a helper function to manually trigger the indexer
CREATE OR REPLACE FUNCTION trigger_nft_mint_indexer()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result jsonb;
BEGIN
  -- This function can be called to manually trigger the indexer
  -- Usage: SELECT trigger_nft_mint_indexer();
  
  PERFORM net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/index-nft-mints',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
    )
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'message', 'Indexer triggered successfully'
  );
END;
$$;

COMMENT ON TABLE indexer_state IS 'Tracks the last processed block for each blockchain indexer to enable continuous syncing without missing events';
COMMENT ON FUNCTION trigger_nft_mint_indexer IS 'Manually trigger the NFT mint indexer edge function. Can be called by authenticated users.';
