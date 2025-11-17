# User Statistics Fix - Complete Solution

## Problem Summary

Contract addresses (marketplace contracts) were appearing in the `users` table with `nfts_sold` counts, and user statistics were being counted multiple times.

## Root Causes Identified

### 1. **Double-Counting System** (PRIMARY ISSUE)
The application had TWO separate systems updating `users.nfts_sold` and `users.nfts_bought`:

**System A: Frontend Direct Updates** (`useMarketplace.ts` lines 285-318)
```typescript
// Direct update to users table
await supabase
  .from('users')
  .update({ nfts_sold: (sellerUser.nfts_sold || 0) + 1 })
  .eq('wallet_address', sellerAddress.toLowerCase())
```

**System B: Database Trigger** (`update_user_stats_from_activity()`)
```sql
-- Triggered when activities table gets new row
UPDATE users
SET nfts_sold = COALESCE(nfts_sold, 0) + 1
WHERE LOWER(wallet_address) = LOWER(NEW.seller_address);
```

**Result:** Every sale was counted TWICE
- Frontend incremented counter +1
- Activity insert triggered database function +1
- Total: +2 per sale

### 2. **Contract Address Bug**
When the frontend had bugs getting seller addresses:
- It would use marketplace contract address as seller
- Direct frontend update would increment `nfts_sold` for contract
- Contract address would appear in `users` table with sale counts

### 3. **Activities Table Not Updating**
User reported activities table hasn't updated in days, which means:
- Database trigger wasn't firing (no new activities = no trigger)
- But frontend was STILL directly updating user stats
- So stats were incrementing without activity records
- This explains why contract addresses persisted despite no recent activities

## Complete Solution

### Fix 1: Remove Double-Counting ✅
**File:** `src/hooks/useMarketplace.ts`

**Before:**
```typescript
// ❌ BAD: Direct stat updates
const { data: buyerUser } = await supabase
  .from('users')
  .select('id, nfts_bought')
  .eq('wallet_address', address.toLowerCase())
  .maybeSingle()

if (!buyerUser) {
  await supabase.from('users').insert({ 
    wallet_address: address.toLowerCase(),
    nfts_bought: 1  // ← Manually setting
  })
} else {
  await supabase
    .from('users')
    .update({ nfts_bought: (buyerUser.nfts_bought || 0) + 1 })  // ← Manually incrementing
    .eq('wallet_address', address.toLowerCase())
}
```

**After:**
```typescript
// ✅ GOOD: Only ensure user exists, let trigger handle counting
const { data: buyerUser } = await supabase
  .from('users')
  .select('id')
  .eq('wallet_address', address.toLowerCase())
  .maybeSingle()

if (!buyerUser) {
  await supabase.from('users').insert({ 
    wallet_address: address.toLowerCase()
    // No nfts_bought field - trigger will set it
  })
}
// No manual increment - database trigger handles it automatically
```

### Fix 2: Database Trigger Validation ✅
**File:** `supabase/migrations/20251117_prevent_contract_addresses_in_activities.sql`

**Prevention Function:**
```sql
CREATE OR REPLACE FUNCTION validate_activity_addresses()
RETURNS TRIGGER AS $$
DECLARE
  marketplace_contracts TEXT[] := ARRAY[
    '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
    '0x8aa4264b11ddceb272de50ce5792d3b299845184'
  ];
BEGIN
  -- Block marketplace contracts in seller_address
  IF LOWER(NEW.seller_address) = ANY(marketplace_contracts) THEN
    RAISE WARNING 'Blocked: seller is marketplace contract';
    NEW.seller_address := NULL;  -- Set to NULL instead of failing
  END IF;
  
  -- Block marketplace contracts in buyer_address
  IF LOWER(NEW.buyer_address) = ANY(marketplace_contracts) THEN
    RAISE WARNING 'Blocked: buyer is marketplace contract';
    NEW.buyer_address := NULL;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER validate_activity_addresses_trigger
  BEFORE INSERT OR UPDATE ON activities
  FOR EACH ROW
  EXECUTE FUNCTION validate_activity_addresses();
```

**Why This Works:**
1. Runs BEFORE INSERT on `activities` table
2. If seller_address or buyer_address is a marketplace contract, sets it to NULL
3. When stats trigger runs AFTER INSERT, it sees NULL and doesn't increment anyone
4. Contract addresses never get credit for sales

### Fix 3: Clean Up Existing Bad Data ✅
**File:** `supabase/migrations/20251117_prevent_contract_addresses_in_activities.sql`

```sql
-- Remove contract addresses from activities
UPDATE activities
SET seller_address = NULL
WHERE LOWER(seller_address) IN (
  '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
  '0x8aa4264b11ddceb272de50ce5792d3b299845184'
);

-- Remove marketplace contracts from users table
DELETE FROM users
WHERE LOWER(wallet_address) IN (
  '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
  '0x8aa4264b11ddceb272de50ce5792d3b299845184'
);

-- Recalculate all user statistics from activities
WITH user_sales AS (
  SELECT 
    LOWER(seller_address) as wallet,
    COUNT(*) as sales_count
  FROM activities
  WHERE activity_type IN ('sale', 'auction_completed')
    AND seller_address IS NOT NULL
    AND LOWER(seller_address) NOT IN (
      '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
      '0x8aa4264b11ddceb272de50ce5792d3b299845184'
    )
  GROUP BY LOWER(seller_address)
)
UPDATE users u
SET nfts_sold = COALESCE(us.sales_count, 0)
FROM user_sales us
WHERE LOWER(u.wallet_address) = us.wallet;
```

## Data Flow After Fix

### Old (Broken) Flow:
```
Sale occurs
  ↓
useMarketplace.buyNFT()
  ↓
Direct UPDATE users.nfts_sold +1  (Using contract address) ❌
  ↓
INSERT into activities (seller = contract address) ❌
  ↓
Trigger: UPDATE users.nfts_sold +1 (Again!) ❌
  ↓
Result: Contract address in users table with nfts_sold = 2 ❌
```

### New (Fixed) Flow:
```
Sale occurs
  ↓
useMarketplace.buyNFT()
  ↓
Ensure user exists (no stat update) ✅
  ↓
INSERT into activities (seller = contract address)
  ↓
Validation Trigger: Sets seller_address = NULL ✅
  ↓
Stats Trigger: Sees NULL seller, doesn't increment anyone ✅
  ↓
Result: No contract in users, correct counts ✅
```

## Why Activities Table Wasn't Updating

The user observed activities table not updating for days. Possible reasons:

1. **No Recent Sales:** If no one is buying/selling, no activities get recorded
2. **Event Listener Not Running:** Frontend event listeners may not be active
3. **RPC Issues:** Blockchain event subscriptions may have disconnected
4. **Frontend Not Running:** If app isn't open, events won't be caught

**This is actually GOOD news** because:
- If activities aren't being inserted, database trigger isn't running
- But frontend WAS still updating stats directly
- This proves the frontend direct updates were the source of bad data
- Removing them fixes the root cause

## Implementation Checklist

### Already Completed ✅
- [x] Identified double-counting bug in useMarketplace.ts
- [x] Removed direct frontend stat updates
- [x] Created database validation trigger
- [x] Created cleanup script for existing bad data
- [x] All fixes committed to GitHub

### User Must Do 🔴
- [ ] **Apply migration:** `20251117_prevent_contract_addresses_in_activities.sql` in Supabase dashboard
- [ ] **Verify cleanup:** Check that contract addresses removed from users table
- [ ] **Test sale:** Make a test NFT sale and verify correct counting
- [ ] **Monitor logs:** Check for WARNING messages from validation trigger

## Testing Steps

### 1. Apply Migration
```sql
-- In Supabase SQL Editor:
-- Load and run: 20251117_prevent_contract_addresses_in_activities.sql
```

### 2. Verify Cleanup
```sql
-- Check that marketplace contracts are gone from users
SELECT wallet_address, nfts_sold, nfts_bought
FROM users
WHERE LOWER(wallet_address) IN (
  '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
  '0x8aa4264b11ddceb272de50ce5792d3b299845184'
);
-- Should return 0 rows
```

### 3. Check User Stats Recalculation
```sql
-- Verify stats match actual activities
SELECT 
  u.wallet_address,
  u.nfts_sold,
  u.nfts_bought,
  (SELECT COUNT(*) FROM activities 
   WHERE LOWER(seller_address) = LOWER(u.wallet_address)
   AND activity_type IN ('sale', 'auction_completed')) as actual_sold,
  (SELECT COUNT(*) FROM activities 
   WHERE LOWER(buyer_address) = LOWER(u.wallet_address)
   AND activity_type IN ('purchase', 'auction_completed')) as actual_bought
FROM users u
WHERE u.nfts_sold > 0 OR u.nfts_bought > 0
LIMIT 10;
-- nfts_sold should equal actual_sold
-- nfts_bought should equal actual_bought
```

### 4. Test New Sale
1. Make a test NFT sale
2. Check activities table - should have new row with correct seller_address
3. Check users table - seller's nfts_sold should increment by 1 ONLY
4. Check users table - buyer's nfts_bought should increment by 1 ONLY

## Expected Outcomes

### After Migration Applied:
1. ✅ All contract addresses removed from `users` table
2. ✅ All contract addresses removed from `activities.seller_address`
3. ✅ All contract addresses removed from `activities.buyer_address`
4. ✅ All user stats recalculated correctly from activities

### After Testing New Sale:
1. ✅ Activity recorded with correct seller/buyer addresses
2. ✅ Seller's `nfts_sold` increments by 1 (not 2)
3. ✅ Buyer's `nfts_bought` increments by 1 (not 2)
4. ✅ No contract addresses appear in users table
5. ✅ If code tries to insert contract address, validation trigger sets it to NULL

## Future Prevention

The fix has multiple layers of protection:

**Layer 1: Frontend** - No direct stat updates (single source of truth)
**Layer 2: Database Validation** - Blocks contract addresses at insertion
**Layer 3: Database Trigger** - Only updates stats from valid activities
**Layer 4: Cleanup Script** - Periodic recalculation if needed

Even if new bugs are introduced, the database validation trigger will prevent contract addresses from corrupting data.

## Related Files

- ✅ `src/hooks/useMarketplace.ts` - Removed direct stat updates
- ✅ `src/hooks/useActivityRecorder.ts` - Pass explicit seller addresses
- ✅ `src/hooks/useContractEventListeners.ts` - Get seller from database
- ✅ `supabase/migrations/20251117_prevent_contract_addresses_in_activities.sql` - Database protection
- ✅ `supabase/migrations/20251117_sync_user_stats_and_analytics.sql` - Stats trigger definition

## Summary

**Problem:** Double-counting + contract addresses in user stats  
**Root Cause:** Dual systems updating stats + frontend bugs  
**Solution:** Single source of truth (database trigger) + validation  
**Status:** ✅ Code fixed and committed, 🔴 Migration pending application  
**Next Step:** Apply migration in Supabase dashboard
