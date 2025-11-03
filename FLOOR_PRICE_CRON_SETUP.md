# Floor Price Cron Job Setup Guide

## Overview
The floor price snapshot system requires hourly updates to track price changes over time (1h, 24h, 7d, 30d).

---

## Option 1: PostgreSQL pg_cron (Recommended)

### Step 1: Run the Migration
```bash
# The migration is already committed
supabase db push
```

### Step 2: Verify the Cron Job
```sql
-- Check if job is scheduled
SELECT * FROM cron.job WHERE jobname = 'hourly-floor-price-snapshots';

-- Check job execution history
SELECT * FROM cron.job_run_details 
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'hourly-floor-price-snapshots')
ORDER BY start_time DESC 
LIMIT 10;
```

### Step 3: Manual Testing
```sql
-- Run the function manually to test
SELECT snapshot_floor_prices();

-- Check if snapshots were created
SELECT * FROM collection_floor_price_cache 
ORDER BY recorded_at DESC 
LIMIT 20;
```

### Cron Expression Explained
- `0 * * * *` = Every hour at minute 0
- `*/15 * * * *` = Every 15 minutes (if you want more frequent updates)
- `0 */2 * * *` = Every 2 hours

---

## Option 2: Supabase Edge Function + External Cron

### Step 1: Deploy the Edge Function
```bash
# Deploy to Supabase
supabase functions deploy update-floor-prices

# Set environment variables (in Supabase dashboard)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
CRON_SECRET=your-random-secret-string
```

### Step 2: Use an External Cron Service

**Option A: GitHub Actions (Free)**
Create `.github/workflows/update-floor-prices.yml`:
```yaml
name: Update Floor Prices
on:
  schedule:
    - cron: '0 * * * *'  # Every hour
  workflow_dispatch:  # Allow manual trigger

jobs:
  update:
    runs-on: ubuntu-latest
    steps:
      - name: Call Supabase Edge Function
        run: |
          curl -X POST \
            https://your-project.supabase.co/functions/v1/update-floor-prices \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}"
```

**Option B: Vercel Cron Jobs**
In `vercel.json`:
```json
{
  "crons": [{
    "path": "/api/update-floor-prices",
    "schedule": "0 * * * *"
  }]
}
```

**Option C: EasyCron / Cron-Job.org (Free tier available)**
- Sign up at https://www.easycron.com or https://cron-job.org
- Add URL: `https://your-project.supabase.co/functions/v1/update-floor-prices`
- Add header: `Authorization: Bearer YOUR_CRON_SECRET`
- Schedule: Every hour

---

## Option 3: Application-Level Cron (Node.js)

If you have a backend server, add this:

```javascript
// server.js or cron.js
const cron = require('node-cron');
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Run every hour at minute 0
cron.schedule('0 * * * *', async () => {
  console.log('Running floor price snapshot...');
  
  try {
    const { error } = await supabase.rpc('snapshot_floor_prices');
    
    if (error) {
      console.error('Error:', error);
    } else {
      console.log('✅ Floor prices updated successfully');
    }
  } catch (err) {
    console.error('Unexpected error:', err);
  }
});

console.log('Cron job scheduled: Floor price snapshots every hour');
```

---

## Monitoring & Troubleshooting

### Check Recent Snapshots
```sql
SELECT 
  collection_address,
  floor_price,
  recorded_at,
  recorded_at - LAG(recorded_at) OVER (PARTITION BY collection_address ORDER BY recorded_at) as time_since_last
FROM collection_floor_price_cache
ORDER BY recorded_at DESC
LIMIT 50;
```

### Check for Missing Collections
```sql
-- Collections that should have snapshots but don't
SELECT uc.contract_address, uc.contract_name
FROM user_contracts uc
WHERE uc.is_verified = true
  AND NOT EXISTS (
    SELECT 1 FROM collection_floor_price_cache cfpc
    WHERE LOWER(cfpc.collection_address) = LOWER(uc.contract_address)
      AND cfpc.recorded_at >= NOW() - INTERVAL '2 hours'
  );
```

### Manual Cleanup (if needed)
```sql
-- Remove old snapshots (keeps last 31 days)
DELETE FROM collection_floor_price_cache
WHERE recorded_at < NOW() - INTERVAL '31 days';
```

---

## Recommended Approach

**For Supabase Projects:** Use **Option 1 (pg_cron)**
- Native PostgreSQL solution
- No external dependencies
- Most reliable
- Already included in Supabase paid plans

**For Free Tier / No pg_cron:** Use **Option 2 (Edge Function + GitHub Actions)**
- Free with GitHub
- Easy to set up
- Runs reliably

---

## Testing

After setup, test with:

```sql
-- 1. Run snapshot manually
SELECT snapshot_floor_prices();

-- 2. Check if data was inserted
SELECT COUNT(*) as snapshot_count, MAX(recorded_at) as latest_snapshot
FROM collection_floor_price_cache;

-- 3. Verify statistics are working
SELECT * FROM get_collection_statistics() LIMIT 5;
```

---

## Next Steps

1. ✅ Run the migration: `supabase db push`
2. ✅ Choose your cron method (pg_cron recommended)
3. ✅ Test manually: `SELECT snapshot_floor_prices();`
4. ✅ Verify data: Check `collection_floor_price_cache` table
5. ✅ Monitor for 24 hours to ensure hourly updates work

Need help with any specific step? Let me know!
