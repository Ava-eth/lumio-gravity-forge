-- Improve user stats cache processing to handle all 2k+ users efficiently
-- Instead of 100 users/hour (20+ hours for 2k users), process 500 users every 30 minutes

-- Drop old cron job
SELECT cron.unschedule('update-user-stats-cache');

-- Updated function to process more users per run
CREATE OR REPLACE FUNCTION update_all_user_stats_cache()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user RECORD;
  v_updated_count INTEGER := 0;
BEGIN
  -- Update stats for ALL users, prioritizing those who haven't been updated recently
  -- Process 500 users per run (every 30 minutes = 1000/hour, full refresh in ~2 hours)
  FOR v_user IN
    SELECT wallet_address
    FROM users
    WHERE wallet_address IS NOT NULL
    ORDER BY 
      -- Prioritize users never updated
      CASE WHEN stats_last_updated_at IS NULL THEN 0 ELSE 1 END,
      -- Then by oldest update first
      stats_last_updated_at ASC NULLS FIRST
    LIMIT 500 -- Process 500 users per run
  LOOP
    PERFORM update_user_stats_cache(v_user.wallet_address);
    v_updated_count := v_updated_count + 1;
  END LOOP;
  
  RAISE NOTICE 'Updated stats cache for % users', v_updated_count;
END;
$$;

-- Schedule cron job to run every 30 minutes (instead of hourly)
-- This processes 1000 users/hour, completing all 2k users in ~2 hours
SELECT cron.schedule(
  'update-user-stats-cache',
  '*/30 * * * *', -- Every 30 minutes
  $$SELECT update_all_user_stats_cache()$$
);

COMMENT ON FUNCTION update_all_user_stats_cache IS 'Updates cached stats for 500 users every 30 minutes. Processes all users in order of last update, ensuring everyone gets refreshed regularly.';
