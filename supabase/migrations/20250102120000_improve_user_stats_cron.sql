-- Stats are now refreshed ON-DEMAND when user views a profile
-- This migration removes the cron job to save egress costs

-- Remove the old cron job (no longer needed)
SELECT cron.unschedule('update-user-stats-cache');

-- Drop the batch update function (no longer needed)
DROP FUNCTION IF EXISTS update_all_user_stats_cache();

-- The refresh_user_stats(wallet) function is still used by the frontend
-- It's called automatically when someone views a profile page
