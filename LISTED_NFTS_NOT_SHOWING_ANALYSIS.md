# Listed NFTs Not Showing - Root Cause Analysis

## Problem Description

After successfully listing NFTs (especially Monad NFTs):
1. ❌ NFTs don't appear in "Recent Listings"
2. ❌ NFTs still show in wallet view
3. ❌ NFTs can be listed again (duplicate listings possible)
4. ❌ `has_active_listing` flag remains `false`

## Root Causes

### 1. Missing Unique Constraint

**Issue:** `marketplace_items` table lacks unique constraint on `(contract_address, token_id)`

**Impact:**
- Frontend code uses `ON CONFLICT (contract_address, token_id)` in upsert
- Without the constraint, the upsert fails silently
- No error is thrown (wrapped in try-catch)
- NFT listing succeeds on-chain but not in database

**Code Location:** `src/hooks/useMarketplace.ts` line ~195
```typescript
try {
  await supabase.from('marketplace_items').upsert({
    contract_address: collectionAddress.toLowerCase(),
    token_id: Number(tokenId),
    // ...
  }, { onConflict: 'contract_address,token_id' }); // ❌ Fails silently
} catch (e) {
  DEBUG && console.warn('marketplace_items upsert failed (non-fatal):', e);
}
```

### 2. Trigger Dependency

**Issue:** The `sync_marketplace_items()` trigger relies on `nft_metadata` being updated first

**Flow:**
```
1. User lists NFT on-chain ✅
2. Frontend updates nft_metadata ✅
3. Trigger should fire → insert into marketplace_items ❌ (may fail)
4. Frontend tries direct upsert → fails due to missing constraint ❌
```

**Problem:** If either step fails, the NFT won't appear in listings

### 3. Missing chain_id Column

**Issue:** Some `marketplace_items` entries may be missing `chain_id`

**Impact:**
- Monad listings (chain_id = 143) not properly tracked
- Recent listings query may filter them out
- Multi-chain support broken

## Data Flow Analysis

### Expected Flow (Working)
```
User clicks "List NFT"
        ↓
Blockchain transaction succeeds
        ↓
nft_metadata updated:
  - is_listed = true
  - seller_address = user
  - marketplace_contract = 0x...
  - owner_address = marketplace
        ↓
Trigger fires → marketplace_items inserted:
  - is_active = true
  - contract_address = collection
  - token_id = X
  - chain_id = 143
        ↓
nft_enriched_view recalculates:
  - has_active_listing = true
        ↓
✅ NFT appears in Recent Listings
✅ NFT hidden from wallet view
✅ Cannot list again
```

### Actual Flow (Broken)
```
User clicks "List NFT"
        ↓
Blockchain transaction succeeds ✅
        ↓
nft_metadata updated ✅
        ↓
Trigger fires → marketplace_items insert FAILS ❌
  (no unique constraint)
        ↓
Frontend upsert FAILS silently ❌
  (no unique constraint)
        ↓
nft_enriched_view shows:
  - has_active_listing = false ❌
        ↓
❌ NFT NOT in Recent Listings
❌ NFT still in wallet view
❌ Can list again (duplicate)
```

## Database State

### Current State (Broken)
```sql
-- nft_metadata
collection_address | token_id | is_listed | seller_address | marketplace_contract
0xABC...          | 1        | true      | 0xUSER...      | 0xMARKET...

-- marketplace_items
-- EMPTY or MISSING ENTRY ❌

-- nft_enriched_view
collection_address | token_id | has_active_listing
0xABC...          | 1        | false ❌
```

### Expected State (Fixed)
```sql
-- nft_metadata
collection_address | token_id | is_listed | seller_address | marketplace_contract
0xABC...          | 1        | true      | 0xUSER...      | 0xMARKET...

-- marketplace_items
contract_address | token_id | is_active | chain_id | seller_wallet_address
0xABC...        | 1        | true      | 143      | 0xUSER... ✅

-- nft_enriched_view
collection_address | token_id | has_active_listing
0xABC...          | 1        | true ✅
```

## Solution

### 1. Add Unique Constraint
```sql
ALTER TABLE marketplace_items 
ADD CONSTRAINT marketplace_items_contract_token_unique 
UNIQUE (contract_address, token_id);
```

**Effect:**
- Enables `ON CONFLICT` clause to work
- Prevents duplicate listings
- Makes upsert succeed

### 2. Backfill Missing Listings
```sql
INSERT INTO marketplace_items (...)
SELECT ...
FROM nft_metadata nm
WHERE nm.is_listed = true
  AND NOT EXISTS (
    SELECT 1 FROM marketplace_items mi
    WHERE mi.contract_address = nm.collection_address
      AND mi.token_id = nm.token_id
  )
ON CONFLICT (contract_address, token_id) DO UPDATE ...
```

**Effect:**
- Fixes all existing listed NFTs
- Populates marketplace_items retroactively
- Syncs database state with blockchain state

### 3. Fix Trigger
```sql
CREATE OR REPLACE FUNCTION sync_marketplace_items()
...
  -- Add chain_id lookup
  SELECT chain_id INTO v_chain_id
  FROM user_contracts
  WHERE LOWER(contract_address) = LOWER(NEW.collection_address);
  
  v_chain_id := COALESCE(v_chain_id, 1625);
  v_currency := CASE WHEN v_chain_id = 143 THEN 'MON' ELSE 'G' END;
  
  INSERT INTO marketplace_items (...)
  VALUES (..., v_chain_id, v_currency, ...)
  ON CONFLICT (contract_address, token_id) DO UPDATE ...
```

**Effect:**
- Properly sets chain_id for Monad listings
- Sets correct currency (MON vs G)
- Handles future listings correctly

## Verification Steps

### 1. Check Database State
```sql
-- Should match
SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true;
SELECT COUNT(*) FROM marketplace_items WHERE is_active = true;
```

### 2. Check Specific NFT
```sql
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.is_listed,
  mi.is_active,
  nev.has_active_listing
FROM nft_metadata nm
LEFT JOIN marketplace_items mi 
  ON nm.collection_address = mi.contract_address 
  AND nm.token_id = mi.token_id
LEFT JOIN nft_enriched_view nev
  ON nm.collection_address = nev.collection_address
  AND nm.token_id = nev.token_id
WHERE nm.collection_address = 'YOUR_COLLECTION'
  AND nm.token_id = YOUR_TOKEN_ID;

-- Expected:
-- is_listed: true
-- is_active: true
-- has_active_listing: true
```

### 3. Check Recent Listings
```sql
SELECT 
  mi.contract_address,
  mi.token_id,
  mi.price,
  mi.currency,
  mi.chain_id,
  mi.created_at,
  mc.collection_name
FROM marketplace_items mi
LEFT JOIN marketplace_collections mc 
  ON mi.contract_address = mc.collection_address
WHERE mi.is_active = true
  AND mi.chain_id = 143  -- Monad
ORDER BY mi.created_at DESC
LIMIT 10;
```

## Testing Checklist

- [ ] Run `FIX_LISTED_NFTS_NOT_SHOWING.sql` in Supabase
- [ ] Verify unique constraint exists
- [ ] Check backfill completed (counts match)
- [ ] List a new Monad NFT
- [ ] Verify it appears in Recent Listings immediately
- [ ] Verify it disappears from wallet view
- [ ] Verify cannot list it again
- [ ] Delist the NFT
- [ ] Verify it disappears from Recent Listings
- [ ] Verify it reappears in wallet view

## Impact

### Before Fix
- ❌ Listed NFTs invisible in marketplace
- ❌ Users confused (listed but not showing)
- ❌ Duplicate listings possible
- ❌ Database out of sync with blockchain
- ❌ Monad listings completely broken

### After Fix
- ✅ All listed NFTs visible in Recent Listings
- ✅ Listed NFTs hidden from wallet view
- ✅ Cannot list same NFT twice
- ✅ Database synced with blockchain
- ✅ Monad listings work perfectly
- ✅ Multi-chain support functional

## Files to Deploy

1. **SQL Migration:** `FIX_LISTED_NFTS_NOT_SHOWING.sql`
   - Run in Supabase SQL Editor
   - Adds unique constraint
   - Backfills missing listings
   - Fixes trigger

2. **No Frontend Changes Needed**
   - Existing code will work once constraint is added
   - Silent failures will become successes

## Deployment Priority

**CRITICAL - Deploy Immediately**

This fix is blocking core marketplace functionality. Without it:
- Users can't see their listings
- Marketplace appears empty
- Users lose trust in the platform
- Revenue is lost (no sales possible)

## Summary

**Root Cause:** Missing unique constraint on `marketplace_items(contract_address, token_id)`

**Impact:** Listed NFTs don't appear in marketplace, still show in wallet, can be listed multiple times

**Fix:** Add constraint + backfill + fix trigger

**Result:** Complete marketplace functionality restored for both Gravity and Monad chains
