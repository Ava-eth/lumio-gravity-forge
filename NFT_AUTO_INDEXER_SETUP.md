# NFT Mint Auto-Indexer Setup Guide

## Overview

This system replaces client-side event listeners with a **server-side blockchain indexer** that runs 24/7, ensuring ALL NFT mints are captured and recorded in the database, even when no one is viewing the collection page.

## Architecture

```
Gravity Blockchain → Edge Function (Every 5 min) → Supabase Database
                                                    ├── nft_metadata table
                                                    ├── activities table
                                                    └── users table (auto-created)
```

## Components

### 1. **index-nft-mints** (Edge Function - Auto-Indexer)
- **Location**: `supabase/functions/index-nft-mints/`
- **Purpose**: Continuous blockchain indexer (runs every 5 minutes via cron)
- **What it does**:
  - Scans recent blocks (500 blocks per run ≈ 42 minutes of activity)
  - Detects NFTMinted events across ALL factory collections
  - Creates/updates nft_metadata records
  - Auto-creates user profiles for new minters
  - Records activities
  - Tracks progress in indexer_state table

### 2. **backfill-nft-data** (Edge Function - On-Demand)
- **Location**: `supabase/functions/backfill-nft-data/`
- **Purpose**: Manual backfill for historical data
- **Two methods**:
  - `supply`: Scans totalSupply and queries ownerOf for each token (slower, complete)
  - `events`: Scans NFTMinted events in block range (faster, requires knowing blocks)

### 3. **indexer_state** (Database Table)
- **Purpose**: Tracks last processed block for each indexer
- **Schema**:
  ```sql
  CREATE TABLE indexer_state (
    indexer_name TEXT PRIMARY KEY,
    last_processed_block TEXT NOT NULL,
    last_updated TIMESTAMPTZ NOT NULL
  );
  ```

## Deployment Steps

### Step 1: Apply Database Migration

```powershell
# Local development
supabase db push

# Or manually run the migration in Supabase Dashboard > SQL Editor
cat supabase/migrations/20251229_add_nft_mint_indexer.sql
```

### Step 2: Deploy Edge Functions

```powershell
# Deploy the auto-indexer
supabase functions deploy index-nft-mints

# Deploy the backfill function
supabase functions deploy backfill-nft-data
```

### Step 3: Set Up Cron Job (Supabase Dashboard)

1. Go to **Supabase Dashboard** → **Database** → **Cron Jobs**
2. Click **Create Cron Job**
3. Configure:
   - **Name**: `index-nft-mints`
   - **Schedule**: `*/5 * * * *` (every 5 minutes)
   - **SQL Command**:
     ```sql
     SELECT net.http_post(
       url := 'https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/index-nft-mints',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')
       )
     ) as request_id;
     ```
   - **Active**: ✅ Enabled

### Step 4: Run Initial Backfill

#### Option A: Backfill All Collections (Recommended for first setup)

```bash
curl -X POST https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/backfill-nft-data \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{"allCollections": true, "method": "supply"}'
```

#### Option B: Backfill Specific Collection

```bash
curl -X POST https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/backfill-nft-data \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "collectionAddress": "0xYourCollectionAddress",
    "method": "supply"
  }'
```

#### Option C: Backfill by Block Range (Fast)

```bash
curl -X POST https://qgpfqigfgnlexepgkncd.supabase.co/functions/v1/backfill-nft-data \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "allCollections": true,
    "method": "events",
    "fromBlock": "5000000",
    "toBlock": "5050000"
  }'
```

## Testing

### 1. Manual Trigger (Test Without Waiting for Cron)

```sql
-- In Supabase SQL Editor
SELECT trigger_nft_mint_indexer();
```

### 2. Check Indexer Progress

```sql
-- View indexer state
SELECT * FROM indexer_state;

-- Expected output:
-- indexer_name | last_processed_block | last_updated
-- nft_mints    | 5123456              | 2025-12-29 12:34:56+00
```

### 3. Verify NFT Data

```sql
-- Check nft_metadata records
SELECT 
  collection_address,
  token_id,
  owner_address,
  name,
  last_synced_at
FROM nft_metadata
ORDER BY last_synced_at DESC
LIMIT 10;
```

### 4. Check Specific User's NFTs

```sql
-- Check if 0x8eb27a7913e5617E6fbeea77ee3d0c5e19e0c1e6 now has records
SELECT * FROM nft_metadata
WHERE owner_address = '0x8eb27a7913e5617e6fbeea77ee3d0c5e19e0c1e6';

SELECT * FROM activities
WHERE from_address = '0x8eb27a7913e5617e6fbeea77ee3d0c5e19e0c1e6'
  AND activity_type = 'mint';
```

## Monitoring

### Check Logs

```powershell
# View edge function logs
supabase functions logs index-nft-mints --tail

# Check for errors
supabase functions logs index-nft-mints | grep "ERROR"
```

### Monitor Performance

```sql
-- Stats query
SELECT 
  COUNT(*) as total_nfts,
  COUNT(DISTINCT collection_address) as collections,
  COUNT(DISTINCT owner_address) as unique_owners,
  MAX(last_synced_at) as last_sync
FROM nft_metadata;
```

## Troubleshooting

### Issue: Cron Job Not Running

**Check**:
1. Supabase Dashboard → Database → Cron Jobs → Verify status is Active
2. Check pg_cron is installed: `SELECT * FROM cron.job;`
3. View cron job history: `SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;`

### Issue: Indexer Stuck on Old Block

**Fix**:
```sql
-- Reset indexer to current block - 1000
UPDATE indexer_state
SET last_processed_block = (
  SELECT (MAX(number) - 1000)::text 
  FROM information_schema.tables -- Placeholder, use actual block query
)
WHERE indexer_name = 'nft_mints';
```

### Issue: Missing NFTs After Backfill

**Verify**:
1. Check if collection is in `user_contracts` table
2. Run backfill again with `method: "supply"` (more thorough)
3. Check RPC endpoint health: `curl https://rpc.gravity.xyz`

### Issue: RPC Rate Limiting

**Solution**:
- Increase delays in edge function (currently 100ms per collection)
- Reduce BLOCKS_PER_BATCH (currently 500)
- Use alternative RPC endpoint

## Performance

- **Block Processing Rate**: 500 blocks every 5 minutes = 6,000 blocks/hour
- **Gravity Block Time**: ~5 seconds = ~720 blocks/hour
- **Catchup Rate**: 8.3x real-time (can catch up to 8 hours of missed blocks per hour)
- **Initial Backfill**: ~10-30 minutes depending on collection size
- **Ongoing Sync**: Near real-time (5-minute latency max)

## Maintenance

### Weekly Tasks
- Check indexer_state to ensure it's progressing
- Review edge function logs for errors
- Verify nft_metadata count is growing

### Monthly Tasks
- Run full backfill to catch any missed events: `{"allCollections": true, "method": "supply"}`
- Analyze indexer performance and adjust BLOCKS_PER_BATCH if needed

## Migration from Client-Side Listeners

The client-side event listener in `useContractEventListeners.ts` is now **supplementary** rather than primary:
- Still works for real-time UI updates when user is on collection page
- Server-side indexer ensures NO mints are missed
- Both systems can run in parallel safely (upsert prevents duplicates)

## Benefits

✅ **24/7 Coverage**: Catches all mints, even when no users online
✅ **Auto User Creation**: Creates user profiles for any new minters
✅ **Database Integrity**: nft_metadata always in sync with blockchain
✅ **Scalable**: Processes multiple collections in parallel
✅ **Resumable**: Tracks progress, can restart without duplicates
✅ **Observable**: Full logging and monitoring via Supabase dashboard

## Cost Considerations

- **Edge Function Invocations**: 288/day (every 5 min) = 8,640/month
- **Supabase Free Tier**: 500K invocations/month ✅ Well within limits
- **RPC Calls**: ~100-500 per invocation depending on collection count
- **Database Operations**: ~10-50 writes per invocation

**Total Cost**: FREE on Supabase free tier 🎉
