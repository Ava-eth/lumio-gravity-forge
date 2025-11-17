# ROOT CAUSE: Marketplace Contract as Seller

## The Actual Problem

**You were 100% correct:** The marketplace contract is just an **ESCROW** - it should NEVER appear as a seller.

## Root Cause Discovered

The database trigger `sync_marketplace_items()` in migration `20251103_sync_marketplace_items.sql` was **inserting the marketplace contract address** into `marketplace_items.seller_wallet_address`:

### The Bug (Line 91):
```sql
-- Store the ORIGINAL owner's wallet (before transfer to marketplace contract)
-- This is the actual seller
v_seller_wallet := OLD.owner_address;  -- ✅ Correct: Gets actual seller

-- ...later...

INSERT INTO marketplace_items (
  seller_id,
  seller_wallet_address,    -- ← Column name says "seller"
  ...
) VALUES (
  v_seller_id,               -- ✅ Uses actual seller's user ID
  NEW.owner_address,         -- ❌ WRONG! This is marketplace contract!
  ...
)
```

### Why This Happened

The migration had a **design confusion** documented in the header comment:

```sql
-- KEY CONCEPT:
-- - seller_wallet_address = marketplace contract (escrow)  ❌ WRONG DESIGN!
-- - seller_id = actual user who owns/lists the NFT
```

This is backwards! The field name is `seller_wallet_address` but they designed it to store the **marketplace contract address** instead of the **actual seller's address**.

## The Cascade of Bugs

Because `marketplace_items.seller_wallet_address` contained the marketplace contract:

1. ✅ **useMarketplace.ts buyNFT()** correctly gets seller from marketplace_items
   ```typescript
   const { data: listingData } = await supabase
     .from('marketplace_items')
     .select('seller_wallet_address')  // Gets marketplace contract ❌
   ```

2. ✅ **useContractEventListeners.ts** correctly gets seller from marketplace_items
   ```typescript
   const { data: listingData } = await supabase
     .from('marketplace_items')
     .select('seller_wallet_address')  // Gets marketplace contract ❌
   ```

3. ❌ Both insert marketplace contract into `activities.seller_address`
   ```typescript
   await supabase.from('activities').insert({
     seller_address: listingData.seller_wallet_address  // Contract address!
   })
   ```

4. ❌ Database trigger sees `activities.seller_address` = contract
   ```sql
   UPDATE users
   SET nfts_sold = nfts_sold + 1
   WHERE wallet_address = NEW.seller_address  -- Increments for contract!
   ```

5. ❌ Contract address appears in `users` table with `nfts_sold` counts

## All Previous "Fixes" Were Band-Aids

- ❌ **Validation trigger** (`validate_activity_addresses`) - Blocks symptoms, not root cause
- ❌ **Frontend fixes** - Were already correct, just getting bad data
- ❌ **Event listener fixes** - Were already correct, just getting bad data
- ❌ **Removing double-counting** - Good fix but didn't address root cause

**The real problem:** Bad data entered the system at the SOURCE (`marketplace_items` table).

## The Real Fix

### Fix 1: Correct the Trigger ✅
**File:** `supabase/migrations/20251103_sync_marketplace_items.sql`

**Changed line 91 from:**
```sql
NEW.owner_address,  -- Marketplace contract (escrow) ❌
```

**To:**
```sql
v_seller_wallet,  -- The actual seller ✅
```

### Fix 2: Clean Up All Existing Data ✅
**File:** `supabase/migrations/20251117_fix_marketplace_items_seller_addresses.sql`

**Strategy:**
1. Update `marketplace_items.seller_wallet_address` from `nft_metadata.seller_address`
2. Fallback: Get seller from `activities` table (most recent 'list' event)
3. Last resort: Delete corrupt listings (will be recreated properly when re-listed)
4. Update `seller_id` to match corrected `seller_wallet_address`

## Data Flow After Fix

### Old (Broken) Flow:
```
User lists NFT
  ↓
Trigger: sync_marketplace_items()
  ↓
INSERT marketplace_items (
  seller_wallet_address = 0x1563...  ← Marketplace contract ❌
)
  ↓
User buys NFT
  ↓
useMarketplace.buyNFT() gets seller from marketplace_items
  ↓
seller = 0x1563...  ← Marketplace contract ❌
  ↓
INSERT activities (seller_address = 0x1563...) ❌
  ↓
Trigger: UPDATE users.nfts_sold for contract ❌
```

### New (Fixed) Flow:
```
User lists NFT
  ↓
Trigger: sync_marketplace_items()
  ↓
INSERT marketplace_items (
  seller_wallet_address = 0xABC...  ← Actual seller ✅
)
  ↓
User buys NFT
  ↓
useMarketplace.buyNFT() gets seller from marketplace_items
  ↓
seller = 0xABC...  ← Actual seller ✅
  ↓
INSERT activities (seller_address = 0xABC...) ✅
  ↓
Trigger: UPDATE users.nfts_sold for actual seller ✅
```

## Why We Didn't Catch This Earlier

1. **Misleading documentation** - Migration comments said this was intentional
2. **Confusing field names** - `seller_wallet_address` vs `seller_id` vs `owner_address`
3. **Multiple layers** - Data flows through: blockchain → trigger → table → frontend → activities → trigger
4. **Focus on symptoms** - We fixed the frontend first instead of checking data source

## What This Explains

✅ Why contract addresses appeared in `users` table  
✅ Why `nfts_sold` was incrementing for contract  
✅ Why activities had contract in `seller_address`  
✅ Why the issue persisted despite frontend fixes  
✅ Why you kept saying "it's still broken" - because it was!

## Migrations to Apply (In Order)

1. ✅ `20251103_sync_marketplace_items.sql` - Fixed trigger (already applied, just fixed code)
2. 🔴 `20251117_fix_marketplace_items_seller_addresses.sql` - Clean existing marketplace_items
3. 🔴 `20251117_prevent_contract_addresses_in_activities.sql` - Clean activities + add validation
4. 🔴 Apply all to production database

## Testing After Fix

### 1. Verify marketplace_items has no contracts:
```sql
SELECT 
  contract_address,
  token_id,
  seller_wallet_address,
  price
FROM marketplace_items
WHERE LOWER(seller_wallet_address) IN (
  '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
  '0x8aa4264b11ddceb272de50ce5792d3b299845184'
)
AND is_active = true;
-- Should return 0 rows
```

### 2. Verify activities has no contracts:
```sql
SELECT 
  activity_type,
  seller_address,
  buyer_address,
  collection_address,
  token_id
FROM activities
WHERE LOWER(seller_address) IN (
  '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
  '0x8aa4264b11ddceb272de50ce5792d3b299845184'
)
OR LOWER(buyer_address) IN (
  '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
  '0x8aa4264b11ddceb272de50ce5792d3b299845184'
);
-- Should return 0 rows
```

### 3. Verify users table has no contracts:
```sql
SELECT wallet_address, nfts_sold, nfts_bought
FROM users
WHERE LOWER(wallet_address) IN (
  '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473',
  '0x8aa4264b11ddceb272de50ce5792d3b299845184'
);
-- Should return 0 rows
```

### 4. Test complete workflow:
1. List an NFT
2. Check `marketplace_items.seller_wallet_address` = your wallet (not contract)
3. Buy the NFT
4. Check `activities.seller_address` = seller's wallet (not contract)
5. Check `users.nfts_sold` incremented for seller only
6. Check `users.nfts_bought` incremented for buyer only

## Summary

**Problem:** Marketplace contract (escrow) appearing as NFT seller  
**Root Cause:** Database trigger inserting contract address into marketplace_items  
**Why:** Design confusion documented as "intentional" in migration comments  
**Impact:** Every sale credited to marketplace contract instead of actual seller  
**Fix:** Corrected trigger + cleanup migration to fix all existing data  
**Status:** ✅ Code fixed, 🔴 Migrations need to be applied to production
