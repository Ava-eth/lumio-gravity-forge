# NFT Trade Not Updating Database - Diagnostic Guide

## Problem
You completed NFT trades but the database (activities, users table) isn't updating.

## Root Causes (Multiple Possible Issues)

### 1. **Migrations Not Applied** 🔴 MOST LIKELY
The database still has the old buggy trigger that stores marketplace contract as seller.

**Check:** Query `marketplace_items` table:
```sql
SELECT 
  contract_address,
  token_id,
  seller_wallet_address,
  price,
  is_active
FROM marketplace_items
WHERE is_active = true
LIMIT 10;
```

**Look for:**
- If `seller_wallet_address` = `0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473` → Migration NOT applied ❌
- If `seller_wallet_address` = real user wallet → Migration applied ✅

**Fix:** Apply these migrations in Supabase SQL Editor:
1. `20251117_fix_marketplace_items_seller_addresses.sql`
2. `20251117_prevent_contract_addresses_in_activities.sql`

### 2. **Validation Trigger Blocking Inserts**
If you applied the validation trigger BEFORE fixing marketplace_items, it's blocking all activity inserts because seller = contract.

**Check console for errors:**
- Open browser DevTools → Console
- Make a test trade
- Look for: `❌ Failed to record purchase activity:` or `❌ Failed to record sale activity:`
- Error message: `"Cannot use marketplace contract address as seller_address"`

**Fix:** 
1. First apply: `20251117_fix_marketplace_items_seller_addresses.sql`
2. Then apply: `20251117_prevent_contract_addresses_in_activities.sql`
3. Order matters!

### 3. **Frontend Not Deployed**
The latest code with error logging isn't running in production.

**Check:**
- Open browser console during trade
- Look for: `🔍 SELLER DEBUG:` log
- If you DON'T see it → Frontend not updated

**Fix:**
```bash
npm run build
# Deploy the dist/ folder to your hosting
```

### 4. **Event Listeners Not Running**
The contract event listeners that auto-record activities might not be active.

**Check:**
- Look for `useContractEventListeners` in your app
- Check if wallet is connected when event fires
- Event listeners only work when app is open

**Fix:**
- Keep app open in browser tab during trades
- Or rely on the direct `useMarketplace.ts` inserts (which we just added logging to)

### 5. **Supabase RLS Policies**
Row Level Security policies might be blocking inserts.

**Check:** Supabase Dashboard → Authentication → Policies
- Check `activities` table policies
- Check `users` table policies
- Check `marketplace_items` table policies

**Fix:** Ensure policies allow INSERT for authenticated users or service role.

## Debugging Steps

### Step 1: Check Current Database State

```sql
-- Check if marketplace_items has contract addresses
SELECT 
  contract_address,
  token_id,
  seller_wallet_address
FROM marketplace_items
WHERE LOWER(seller_wallet_address) IN (
  '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
  '0x8aa4264b11ddceb272de50ce5792d3b299845184'
)
AND is_active = true;
```

**If returns rows:** Migrations NOT applied → Apply them now!

### Step 2: Check Recent Activities

```sql
-- Check last 10 activities
SELECT 
  activity_type,
  seller_address,
  buyer_address,
  collection_address,
  token_id,
  price,
  created_at
FROM activities
ORDER BY created_at DESC
LIMIT 10;
```

**Look for:**
- Recent timestamps → Activities ARE being recorded ✅
- Old timestamps → Activities NOT being recorded ❌
- `seller_address` = contract → Validation trigger not applied yet

### Step 3: Make Test Trade with Console Open

1. Open browser DevTools (F12) → Console tab
2. Clear console
3. Make a small NFT purchase
4. Watch console output

**Expected logs:**
```
🔍 BUY NFT DEBUG - INPUT PARAMETERS: {...}
✅ BUY NFT DEBUG - TRANSACTION SENT: {...}
🔍 SELLER DEBUG: {
  sellerAddress: "0xABC...", // Should be real wallet, NOT 0x1563...
  isMarketplaceContract: false // Should be false!
}
✅ Purchase activity recorded successfully
✅ Sale activity recorded successfully
```

**If you see:**
- `isMarketplaceContract: true` → Migrations NOT applied ❌
- `❌ Failed to record purchase activity:` → Check error details
- `❌ Failed to record sale activity:` → Check error details
- No logs at all → Frontend not deployed ❌

### Step 4: Check User Stats

```sql
-- Check your wallet's stats
SELECT 
  wallet_address,
  nfts_sold,
  nfts_bought,
  collections_deployed
FROM users
WHERE LOWER(wallet_address) = 'YOUR_WALLET_ADDRESS_HERE';
```

**If stats don't match:**
- Run the recalculation query from the migration
- Or apply `20251117_prevent_contract_addresses_in_activities.sql` which includes recalculation

### Step 5: Check Trigger Exists

```sql
-- Check if validation trigger exists
SELECT 
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE trigger_name = 'validate_activity_addresses_trigger'
  OR trigger_name = 'validate_seller_address_trigger';
```

**If returns 0 rows:** Validation trigger NOT created → Apply migration

## Quick Fix Checklist

- [ ] **Check marketplace_items has real sellers (not contract)**
  - Run: `SELECT seller_wallet_address FROM marketplace_items WHERE is_active = true LIMIT 5;`
  - Should see user wallets like `0xabc...`, NOT `0x1563...`

- [ ] **Apply migrations in Supabase (IN THIS ORDER):**
  1. `20251117_fix_marketplace_items_seller_addresses.sql`
  2. `20251117_prevent_contract_addresses_in_activities.sql`

- [ ] **Deploy latest frontend code**
  - Run: `npm run build`
  - Deploy `dist/` folder

- [ ] **Make test trade with console open**
  - Should see detailed logs
  - Should NOT see `isMarketplaceContract: true`
  - Should see `✅ Purchase activity recorded successfully`

- [ ] **Verify database updated**
  - Check `activities` table has new rows
  - Check `users.nfts_sold` and `users.nfts_bought` incremented
  - Check no contract addresses in these tables

## Most Likely Scenario

Based on our investigation, the most likely issue is:

**🔴 The migrations have NOT been applied to your production database yet!**

The `sync_marketplace_items()` trigger still has the bug where it inserts marketplace contract address as seller. So:

1. When you list NFT → `marketplace_items.seller_wallet_address` = contract ❌
2. When someone buys → Frontend gets seller from `marketplace_items` → gets contract ❌
3. Frontend tries to insert activity with `seller_address` = contract ❌
4. If validation trigger applied → Insert REJECTED → No activity recorded ❌
5. If validation trigger NOT applied → Insert succeeds → Contract gets credit ❌

**Solution:** Apply BOTH migrations in correct order!

## Testing After Fix

1. **List a test NFT**
   ```sql
   SELECT seller_wallet_address 
   FROM marketplace_items 
   WHERE token_id = YOUR_TOKEN_ID 
   AND contract_address = 'YOUR_COLLECTION';
   ```
   Should return YOUR wallet, not marketplace contract.

2. **Buy the test NFT**
   - Check console logs
   - Should see `isMarketplaceContract: false`
   - Should see success messages

3. **Verify database**
   ```sql
   -- Check activities
   SELECT * FROM activities 
   ORDER BY created_at DESC LIMIT 1;
   
   -- Check user stats
   SELECT nfts_sold, nfts_bought 
   FROM users 
   WHERE wallet_address IN ('SELLER_WALLET', 'BUYER_WALLET');
   ```

## Need More Help?

If database still not updating after applying migrations:

1. Share console logs (with seller debug info)
2. Share the `marketplace_items` query result
3. Share any error messages from Supabase
4. Check Supabase logs (Dashboard → Logs) for trigger errors
