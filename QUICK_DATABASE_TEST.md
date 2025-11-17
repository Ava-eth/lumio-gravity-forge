# Quick Database Update Test

Good news: `marketplace_items.seller_wallet_address` = `0x74316de712d9db0eb8c2f247ff7689154def6c7b` (real wallet, not contract) ✅

This means the trigger is working correctly. But if trades aren't updating the database, let's find out why.

## Test Steps

### 1. Deploy Latest Frontend
```bash
npm run build
# Deploy the dist/ folder to your hosting
```

### 2. Make a Test Trade with Console Open

1. Open browser DevTools (F12) → Console tab
2. Clear console (trash icon)
3. Buy a small NFT
4. **Watch for these specific logs:**

**Expected Flow:**
```javascript
🔍 STARTING DATABASE UPDATE: {
  buyerAddress: "0xYourWallet...",
  collectionAddress: "0x...",
  tokenId: 123,
  txHash: "0x..."
}

🔍 SELLER DEBUG: {
  sellerAddress: "0x74316de712d9db0eb8c2f247ff7689154def6c7b",
  hasValidSeller: true,
  isMarketplaceContract: false
}

📝 ABOUT TO INSERT PURCHASE ACTIVITY: {
  activity_type: "purchase",
  seller_address: "0x74316de712d9db0eb8c2f247ff7689154def6c7b",
  buyer_address: "0xYourWallet...",
  ...
}

✅ Purchase activity recorded successfully: [...]

📝 ABOUT TO INSERT SALE ACTIVITY: {
  activity_type: "sale",
  seller_address: "0x74316de712d9db0eb8c2f247ff7689154def6c7b"
}

✅ Sale activity recorded successfully: [...]
```

### 3. If You See Errors

**Look for these error patterns:**

#### Error Pattern 1: Permission Denied
```javascript
❌ Failed to record purchase activity: {
  message: "permission denied",
  code: "42501"
}
```
**Fix:** Check Supabase RLS policies on `activities` table.

#### Error Pattern 2: Validation Trigger Blocking
```javascript
❌ Failed to record purchase activity: {
  message: "Cannot use marketplace contract address...",
  hint: "Get seller from marketplace_items table instead"
}
```
**Fix:** The seller IS the marketplace contract somehow. Need to check why `marketplace_items` has contract.

#### Error Pattern 3: No Seller Found
```javascript
❌ CRITICAL: No valid seller address found! Cannot record activities.
```
**Fix:** The listing doesn't exist in `marketplace_items` or `is_active = false`.

#### Error Pattern 4: Duplicate Transaction Hash
```javascript
❌ Failed to record purchase activity: {
  message: "duplicate key value violates unique constraint",
  code: "23505"
}
```
**Fix:** Same transaction already recorded. This might actually mean it WAS recorded!

### 4. Check Database Directly

After making a trade, run these queries:

#### Check if activities were inserted:
```sql
SELECT 
  activity_type,
  seller_address,
  buyer_address,
  collection_address,
  token_id,
  price,
  transaction_hash,
  created_at
FROM activities
WHERE transaction_hash = 'YOUR_TX_HASH_FROM_CONSOLE'
ORDER BY created_at DESC;
```

Should return 2 rows (1 purchase, 1 sale).

#### Check if user stats updated:
```sql
SELECT 
  wallet_address,
  nfts_sold,
  nfts_bought
FROM users
WHERE LOWER(wallet_address) IN (
  'SELLER_WALLET_LOWERCASE',
  'BUYER_WALLET_LOWERCASE'
);
```

Stats should have incremented.

### 5. Check Supabase RLS Policies

If you see "permission denied" errors:

1. Go to Supabase Dashboard
2. Navigate to: Database → Tables → activities
3. Click "Policies" tab
4. Check if there's an INSERT policy

**Expected policy:**
```sql
-- Allow authenticated users to insert activities
CREATE POLICY "Users can insert activities"
ON activities
FOR INSERT
TO authenticated
USING (true);
```

Or for service role:
```sql
-- Allow service role to insert
CREATE POLICY "Service role can insert"
ON activities
FOR INSERT
TO service_role
USING (true);
```

### 6. Check Trigger Status

Verify the stats trigger exists and is active:

```sql
SELECT 
  trigger_name,
  event_manipulation,
  action_timing,
  event_object_table
FROM information_schema.triggers
WHERE event_object_table = 'activities'
  AND trigger_name LIKE '%user_stats%';
```

Should return: `update_user_stats_trigger` with `AFTER INSERT`.

## Most Likely Issues

Based on `marketplace_items` having correct seller:

### Issue 1: RLS Policy Blocking Inserts
**Symptom:** Error code `42501` or "permission denied"  
**Fix:** Add INSERT policy to `activities` table for authenticated users

### Issue 2: Frontend Not Deployed
**Symptom:** No console logs at all  
**Fix:** Run `npm run build` and deploy

### Issue 3: Trigger Disabled
**Symptom:** Activities insert successfully but stats don't update  
**Fix:** Run the stats sync migration

### Issue 4: Already Working!
**Symptom:** Console shows success but you think it's not updating  
**Fix:** Check with fresh SQL query - data might be cached in your view

## Share These With Me

If still not working, share:

1. **Console output** (copy ALL the logs from a test trade)
2. **Any error messages** (especially the detailed error objects)
3. **Result of this query:**
   ```sql
   SELECT * FROM activities 
   WHERE created_at > NOW() - INTERVAL '1 hour'
   ORDER BY created_at DESC;
   ```
4. **Supabase RLS policies** on activities table

This will tell us exactly what's blocking the update!
