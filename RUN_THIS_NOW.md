# 🚨 EMERGENCY FIX - Run This NOW

## Problem

You have 2 NFTs that are:
- ✅ Listed on-chain (in marketplace contract)
- ❌ NOT marked as listed in database
- ❌ Still showing in profile as "not listed"
- ❌ Delist buttons not active

## Solution - 3 Steps

### Step 1: Open Supabase SQL Editor

1. Go to https://supabase.com/dashboard
2. Select your project
3. Click "SQL Editor" in left sidebar

### Step 2: Run the Emergency Fix

1. Open the file: `EMERGENCY_FIX_LISTED_NFTS.sql`
2. Copy the ENTIRE contents
3. Paste into Supabase SQL Editor
4. Click "Run" button

**This will:**
- Add unique constraint (if missing)
- Mark NFTs as listed in `nft_metadata`
- Sync to `marketplace_items`
- Fix `has_active_listing` flag

### Step 3: Refresh Frontend

1. Go to your marketplace website
2. Hard refresh: **Ctrl+Shift+R** (Windows) or **Cmd+Shift+R** (Mac)
3. Go to your Profile page
4. Check "Listed" tab

**Expected Result:**
- ✅ 2 NFTs should appear in "Listed" tab
- ✅ Delist buttons should be visible and active
- ✅ NFTs should NOT be in "NFTs" tab anymore

## Verification

After running the SQL, check the output at the bottom. You should see:

```
EMERGENCY FIX COMPLETE
┌─────────────────────┬───────┐
│ listed_in_metadata  │ 2     │
│ active_in_marketplace│ 2    │
│ has_active_listing_count│ 2 │
│ sync_status         │ ✅ SYNCED │
└─────────────────────┴───────┘
```

## If It Doesn't Work

### Issue: seller_address is NULL

Run this in SQL Editor:
```sql
-- Check if seller is NULL
SELECT collection_address, token_id, seller_address
FROM nft_metadata
WHERE is_listed = true
  AND (seller_address IS NULL OR seller_address = '0x0000000000000000000000000000000000000000');

-- If you see your NFTs, manually set seller:
UPDATE nft_metadata
SET seller_address = 'YOUR_WALLET_ADDRESS_HERE'
WHERE collection_address = 'COLLECTION_ADDRESS'
  AND token_id = TOKEN_ID;
```

### Issue: Still not showing in Listed tab

1. Check browser console for errors (F12)
2. Clear browser cache completely
3. Try incognito/private window
4. Check if you're logged in with correct wallet

### Issue: Delist button still not active

Check the database:
```sql
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.is_listed,
  nm.seller_address,
  mi.is_active,
  nev.has_active_listing
FROM nft_metadata nm
LEFT JOIN marketplace_items mi ON nm.collection_address = mi.contract_address AND nm.token_id = mi.token_id
LEFT JOIN nft_enriched_view nev ON nm.collection_address = nev.collection_address AND nm.token_id = nev.token_id
WHERE nm.owner_address = '0x1b7aa2f821f4f1b46e193c39c2c5d071e25eb5cc';  -- Monad marketplace
```

All should be `true`.

## Why This Happened

The database wasn't synced when you listed the NFTs because:
1. Missing unique constraint on `marketplace_items`
2. Frontend upsert failed silently
3. Trigger didn't fire or failed

The emergency fix:
1. Adds the constraint
2. Backfills the data
3. Syncs everything

## After This Fix

Future listings will work correctly because:
- ✅ Unique constraint is in place
- ✅ Trigger is fixed
- ✅ Frontend upsert will succeed

## Need Help?

If this doesn't fix it, provide:
1. The SQL output (copy/paste)
2. Browser console errors (F12 → Console tab)
3. Your wallet address
4. Collection address and token IDs of the 2 NFTs

---

**Run the SQL now and let me know the result!** 🚀
