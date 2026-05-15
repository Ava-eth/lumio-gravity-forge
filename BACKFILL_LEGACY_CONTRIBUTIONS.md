# Legacy Launchpad Contribution Backfill

Professional backfill script to sync historical contributions from the legacy launchpad contract to Supabase.

## Overview

This script:
- **Fetches all historical `ContributionMade` events** from the legacy launchpad contract (0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225) on Gravity chain
- **Links projects** by `chain_project_id` to existing Supabase records
- **Creates minimal project records** if needed (for legacy projects not yet in DB)
- **Upserts contribution records** with proper deduplication
- **Updates on-chain amounts** (`raised_amount`) if newer than DB values

## Prerequisites

Ensure you have:

```bash
npm install viem @supabase/supabase-js dotenv
```

These are already in your dependencies, but verify:

```bash
npm ls viem @supabase/supabase-js
```

## Environment Setup

Create or update your `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_GRAVITY_LAUNCHPAD_LEGACY_ADDRESS=0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225
```

**Or use Supabase service role key** for better permissions (edit script line 66 if needed).

## Usage

### Basic (All Historical Events)

```bash
node backfill-legacy-contributions.mjs
```

### With Block Range

```bash
# From block 1000 to latest
node backfill-legacy-contributions.mjs --from-block 1000 --to-block latest

# From genesis to block 5000
node backfill-legacy-contributions.mjs --from-block 0 --to-block 5000
```

## Output Example

```
ℹ️  Starting legacy contribution backfill...
ℹ️  Legacy Launchpad: 0xb112052cd8dfd98bc11bea0bf42f1edf1da08225
ℹ️  Gravity RPC: https://rpc.gravity.xyz
ℹ️  Block range: 0 → latest
ℹ️  Fetching ContributionMade events...
✅ Found 42 contribution event(s)
ℹ️  [1/42] Processing project #1 contribution from 0x1234...
✅   → Synced 100 G from 0x1234... for project #1
...
============================================================
Backfill Summary:
  ✅ Synced: 41 contribution(s)
  ⚠️  Skipped: 0
  ❌ Errors: 1
============================================================
```

## What It Does Step-by-Step

### For Each Event:

1. **Lookup Project** by `chain_project_id`
   - If found: Update `raised_amount` if newer
   - If not found: Create minimal project record with legacy factory address

2. **Upsert Contribution** with deduplication
   - Key: `(project_id, contributor_wallet)`
   - Creates new or updates existing contribution
   - Prevents duplicate records from re-runs

3. **Log Results**
   - Success: Amount + contributor (first 10 chars)
   - Errors: Full error message for debugging

## Safety Features

✅ **Idempotent**: Running multiple times won't duplicate records  
✅ **Non-destructive**: Only syncs on-chain → DB, doesn't modify historical data  
✅ **Error tolerant**: Logs per-event errors, completes partial backfills  
✅ **Rate limited**: 100ms delays between events to avoid overwhelming RPC/DB  

## Troubleshooting

### "No events found"

- Check block range is correct
- Verify legacy launchpad address matches `VITE_GRAVITY_LAUNCHPAD_LEGACY_ADDRESS`
- Confirm RPC is accessible: `curl https://rpc.gravity.xyz`

### "Project lookup failed"

- Supabase credentials invalid
- Network connectivity issue
- Try with smaller block range first

### "Failed to upsert"

- DB schema mismatch (check `launchpad_contributions` columns)
- RLS policy blocking writes (service role key recommended)
- Foreign key constraint (project_id doesn't exist in `launchpad_projects`)

## Performance Notes

- **Events per second**: ~5-10 (limited by RPC + DB rate limits)
- **1,000 events**: ~2-3 minutes
- **10,000 events**: ~20-30 minutes
- For large-scale runs, use RPC endpoint with higher rate limits

## After Backfill

### Verify Success

```sql
-- Check synced contributions
SELECT COUNT(*) as contribution_count, 
       SUM(amount) as total_synced_g
FROM launchpad_contributions
WHERE project_id IN (
  SELECT id FROM launchpad_projects 
  WHERE factory_address = '0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225'
);

-- Check updated project raised amounts
SELECT chain_project_id, raised_amount, updated_at
FROM launchpad_projects 
WHERE factory_address = '0xB112052cD8dFD98BC11beA0BF42f1edf1dA08225'
ORDER BY updated_at DESC
LIMIT 10;
```

### Next Steps

1. ✅ Backfill completed
2. ✅ Event listener now catches **new** contributions going forward
3. ✅ UI fallback queries can now display legacy contributions
4. 🚀 Consider running a sync every 24h or on demand via edge function

## Scheduling (Optional)

Run on a cron schedule via:

- **Supabase Edge Function**: Call the script on a timer
- **GitHub Actions**: Daily scheduled workflow
- **Manual**: Run as needed before marketing campaigns

## Files Modified

- `backfill-legacy-contributions.mjs` — This script
- `.env.local` — Add Supabase credentials
- No changes to source code required ✅

## Questions?

Check existing diagnostic scripts for patterns:
- `check-marketplace-collections.mjs`
- `refresh-all-user-stats.mjs`
- `test-cache-update.mjs`
