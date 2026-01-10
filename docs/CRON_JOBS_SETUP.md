# Cron Jobs Setup for Marketplace Collections

## Overview
Set up periodic syncing to keep the `marketplace_collections` table fresh with latest data.

## Required Cron Jobs

### 1. External Collections Sync (Every 30 minutes)
**Function:** `sync-external-collections`  
**Frequency:** `*/30 * * * *` (every 30 minutes)  
**Purpose:** Fetch and update external Gravity collections from Indexer API

### 2. Stats Update (Every 15 minutes)
**Function:** `update-collection-stats`  
**Frequency:** `*/15 * * * *` (every 15 minutes)  
**Purpose:** Update floor prices, volumes, and sales stats for all collections

## Setup via Supabase Dashboard

1. **Navigate to Database → Cron Jobs**  
   URL: https://supabase.com/dashboard/project/qgpfqigfgnlexepgkncd/database/cron-jobs

2. **Create Job #1: External Collections Sync**
   ```sql
   -- Name: sync-external-collections-periodic
   -- Schedule: */30 * * * * (every 30 minutes)
   
   SELECT
     net.http_post(
       url := current_setting('app.settings.api_url') || '/functions/v1/sync-external-collections',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
       )::jsonb
     );
   ```

3. **Create Job #2: Stats Update**
   ```sql
   -- Name: update-collection-stats-periodic
   -- Schedule: */15 * * * * (every 15 minutes)
   
   SELECT
     net.http_post(
       url := current_setting('app.settings.api_url') || '/functions/v1/update-collection-stats',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
       )::jsonb
     );
   ```

## Alternative: Using pg_cron Extension

If you prefer direct function calls instead of HTTP:

```sql
-- Enable pg_cron (already enabled in Supabase)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule external collections sync (every 30 minutes)
SELECT cron.schedule(
  'sync-external-collections-periodic',
  '*/30 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/sync-external-collections',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('service_role.jwt_secret', true)
    )::jsonb
  );
  $$
);

-- Schedule stats update (every 15 minutes)
SELECT cron.schedule(
  'update-collection-stats-periodic',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/update-collection-stats',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('service_role.jwt_secret', true)
    )::jsonb
  );
  $$
);
```

## Monitoring

### Check Cron Job Status
```sql
-- View scheduled jobs
SELECT * FROM cron.job;

-- View job run history
SELECT * FROM cron.job_run_details 
ORDER BY start_time DESC 
LIMIT 20;
```

### Manual Trigger (for testing)
```bash
# Via local script
node scripts/initial-sync-collections.mjs

# Via curl
curl -X POST \
  https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/sync-external-collections \
  -H "Authorization: Bearer YOUR_ANON_KEY"

curl -X POST \
  https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/update-collection-stats \
  -H "Authorization: Bearer YOUR_ANON_KEY"
```

### Check Sync Status
```bash
node scripts/check-collection-sync-status.mjs
```

## Troubleshooting

### Cron Jobs Not Running
1. Check if pg_cron extension is enabled: `SELECT * FROM pg_extension WHERE extname = 'pg_cron';`
2. Verify job is scheduled: `SELECT * FROM cron.job;`
3. Check job run history for errors: `SELECT * FROM cron.job_run_details WHERE status = 'failed';`

### Edge Functions Timing Out
- External sync processes 435+ collections (takes 2-3 minutes)
- Stats update processes 27 Lumio collections (takes 30-60 seconds)
- If timing out, reduce batch size in the edge functions

### Data Not Updating
1. Check `last_synced_at` column: `SELECT collection_address, last_synced_at FROM marketplace_collections ORDER BY last_synced_at DESC LIMIT 10;`
2. Run manual sync to test: `node scripts/initial-sync-collections.mjs`
3. Check edge function logs in Supabase Dashboard

## Performance Optimization

**Current Setup:**
- 462 collections total (27 Lumio Factory + 435 External)
- External sync: ~3 minutes for full refresh
- Stats update: ~1 minute for Lumio Factory collections

**Optimization Tips:**
1. Increase batch size from 10 to 20 in edge functions for faster processing
2. Add indexes on frequently queried columns (already done)
3. Consider incremental updates instead of full refresh (only update collections with recent activity)

## Next Steps

1. ✅ Initial sync completed (462 collections)
2. ⏳ **Set up cron jobs** (follow instructions above)
3. ⏳ Test automatic syncing (wait 15-30 minutes)
4. ⏳ Monitor collections page performance
5. ⏳ Adjust sync frequency if needed based on load
