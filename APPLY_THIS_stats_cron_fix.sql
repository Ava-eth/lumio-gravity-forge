-- INSTRUCTIONS: Copy and paste this into Supabase SQL Editor
-- This removes the cron job - stats now refresh on-demand when user views profile

-- Step 1: Remove the cron job (no longer needed)
SELECT cron.unschedule('update-user-stats-cache');

-- Step 2: Drop the batch update function (no longer needed)
DROP FUNCTION IF EXISTS update_all_user_stats_cache();

-- Done! Stats are now refreshed on-demand via refresh_user_stats() 
-- when a user visits a profile page.
