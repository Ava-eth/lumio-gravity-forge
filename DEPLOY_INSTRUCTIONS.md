# 🚨 IMMEDIATE ACTION REQUIRED - Deploy SQL Migration

## What Just Happened

**Code deployed successfully** (commit 4336b87) with fixes for:
- ❌ Foreign key relationship errors (PGRST200)
- ❌ RPC rate limiting (429 errors)
- ❌ Slow page loads (5-20 seconds)

**But the site won't be fully fixed until you apply the SQL migration!**

## Step 1: Apply SQL Migration to Supabase (CRITICAL)

### Option A: Supabase Dashboard (Recommended)
1. Go to: https://supabase.com/dashboard/project/qgpfqigfgnlexepgkncd/sql
2. Click "New Query"
3. Copy ALL contents of: `/workspaces/lumio-gravity-forge/supabase/migrations/20251128_fix_foreign_key_and_view.sql`
4. Paste into SQL Editor
5. Click "Run" (or press Cmd/Ctrl+Enter)
6. Verify success: Should say "Success. No rows returned"

### Option B: Supabase CLI
```bash
# From project root
supabase db push
```

## Step 2: Test the Fix

### Check Production Site
Navigate to these pages and check browser console (F12):

1. **Profile Page**: https://your-site.com/profile/0xYourAddress
   - Look for: `"⚡ Fast query: Fetching marketplace listings"`
   - Should NOT see: `"❌ Error fetching marketplace"` or `"429 Too Many Requests"`

2. **Explore Page**: https://your-site.com/explore
   - Should load in < 2 seconds
   - No PGRST200 errors

3. **Collections Page**: https://your-site.com/collections
   - Should load in < 2 seconds
   - No RPC rate limiting

### Expected Console Output (Good Signs)
```
⚡ Fast query: Fetching marketplace listings from database
✅ Fast query: 8 active listings with metadata
⚡ Fast query: Fetching marketplace auctions from database
✅ Fast query: 0 active auctions
```

### Bad Signs (Migration Not Applied)
```
❌ Error fetching marketplace listings: {code: 'PGRST200', ...}
POST https://rpc.gravity.xyz/ 429 (Too Many Requests)
```

## Step 3: Verify Performance

Time the page loads:
- **Profile**: Should be < 2s (was 5-10s)
- **Explore**: Should be < 2s (was 8-15s)
- **Collections**: Should be < 2s (was 10-20s)

## What the Migration Does

```sql
-- Creates a view that pre-joins marketplace + metadata
CREATE VIEW nft_enriched_view AS
SELECT nm.*, em.* 
FROM nft_metadata nm
LEFT JOIN external_marketplace_items em 
  ON nm.collection_address = em.collection_address 
  AND nm.token_id::text = em.token_id  -- Handles type mismatch
  AND em.is_active = true;

-- Adds indexes for fast lookups
CREATE INDEX idx_external_marketplace_compound ...
CREATE INDEX idx_nft_metadata_compound ...
```

## Troubleshooting

### If migration fails:
```bash
# Check if view already exists
SELECT * FROM nft_enriched_view LIMIT 1;

# If it exists with wrong schema, drop and recreate:
DROP VIEW IF EXISTS nft_enriched_view;
# Then run the migration again
```

### If still seeing errors after migration:
1. Hard refresh browser (Ctrl+Shift+R / Cmd+Shift+R)
2. Clear React Query cache:
   - Open browser console
   - Run: `localStorage.clear(); location.reload();`
3. Check Supabase logs for any RLS policy issues

## Why This Fix Works

**Before**: Used Supabase relationship syntax `nft:nft_metadata!inner(...)` which required a foreign key that didn't exist.

**After**: Use 2-query pattern:
1. Query marketplace items (1 query)
2. Query metadata for collections (1 query)
3. Join in JavaScript with Map lookup (instant)

**Result**: 
- No foreign key needed
- No type mismatch errors  
- 2 DB queries vs 2000+ RPC calls
- 10-50x faster load times

## Files Changed (Already Deployed)

- ✅ `src/hooks/useAllMarketplaceListingsFast.ts` - Fixed all 4 hooks
- ✅ `supabase/migrations/20251128_fix_foreign_key_and_view.sql` - New migration
- ✅ `PERFORMANCE_FIX_DETAILS.md` - Full technical analysis

## Next Steps After Verification

1. Monitor error logs for 24 hours
2. Check RPC usage (should drop to near-zero)
3. Optional: Remove old blockchain fallback hooks from Profile.tsx, Collections.tsx, NFTSortedList.tsx
4. Optional: Add background sync service to keep external_marketplace_items fresh

## Need Help?

If site is still slow after applying migration:
1. Check Supabase dashboard > Database > Indexes (should see new compound indexes)
2. Check browser Network tab > Filter by "supabase.co" (should see 200 status codes)
3. Share console log errors for debugging
