# Marketplace Listing Bug Analysis

**Date:** December 16, 2025  
**Status:** In Progress  
**Severity:** High - Affects all marketplace listings

---

## Executive Summary

Listed NFTs are not appearing correctly on user profiles and marketplace. The root causes are:
1. Multiple processes updating the same database tables simultaneously (race conditions)
2. Sync functions overwriting listing status
3. Missing database table for edge function state tracking

---

## Issue Timeline

### Original Symptoms
1. User's listed NFTs not showing on profile (showed 2 instead of expected amount)
2. `marketplace_items.seller_wallet_address` storing marketplace escrow address instead of actual seller
3. `marketplace_items.marketplace_contract` always NULL
4. Data fluctuating - listings appearing and disappearing randomly

### Root Causes Identified

#### 1. Database Trigger Bug (FIXED)
**File:** `sync_marketplace_items` trigger  
**Problem:** Used `OLD.owner_address` (marketplace contract for escrow) instead of `NEW.seller_address` (actual seller)  
**Fix Applied:** Migration `20251216_fix_sync_marketplace_items_trigger.sql`

#### 2. Sync Functions Overwriting Listing Status (FIXED)
**Files:**
- `src/hooks/useContractSync.ts` (line 178-189)
- `src/hooks/useSyncUserNFTs.ts` (line 105-118)

**Problem:** These sync functions did upserts with `is_listed: false`, overwriting listing status even for listed NFTs  
**Fix Applied:** Now check if NFT exists first; only set `is_listed: false` for new entries

#### 3. Client-Side Event Listener Race Conditions (HOTFIX APPLIED)
**File:** `src/hooks/useMarketplaceEventListener.ts`

**Problem:** 
- Runs in EVERY user's browser simultaneously
- Multiple browsers processing the same blockchain events
- Events not sorted by block number (list/delist events processed out of order)
- Created duplicate/conflicting database entries

**Hotfix Applied:** Disabled the client-side event listener entirely (`EVENT_LISTENER_ENABLED = false`)

#### 4. Missing indexer_state Table (NEEDS FIX)
**Problem:** Edge function `index-marketplace-events` fails with 500 error because `indexer_state` table doesn't exist  
**Migration Created:** `20251216_create_indexer_state_and_cleanup.sql`

---

## Current Database State

### Tables Involved

| Table | Purpose | Current State |
|-------|---------|---------------|
| `nft_metadata` | NFT ownership and listing status | Has `is_listed`, `seller_address`, `marketplace_contract` columns |
| `marketplace_items` | Active marketplace listings (Lumio Factory NFTs) | EMPTY (all entries marked inactive during cleanup) |
| `external_marketplace_items` | External NFT listings (Open Market) | Separate system, not affected |
| `indexer_state` | Tracks edge function progress | DOES NOT EXIST - needs creation |

### Key Columns in marketplace_items

| Column | Expected Value | Was Getting |
|--------|---------------|-------------|
| `seller_wallet_address` | User's wallet address | Marketplace contract address |
| `marketplace_contract` | V1 or V2 marketplace address | NULL |
| `is_active` | true for listed NFTs | Fluctuating |

---

## Data Flow Architecture

### When User Lists an NFT

```
1. User clicks "List NFT"
        ↓
2. useMarketplace.ts → listNFT()
   - Calls blockchain contract
   - Updates nft_metadata: seller_address, is_listed=true, marketplace_contract
        ↓
3. Database Trigger: sync_marketplace_items
   - Fires on nft_metadata UPDATE
   - Creates/updates marketplace_items entry
        ↓
4. [DISABLED] useMarketplaceEventListener
   - WAS catching blockchain events and updating DB
   - Caused race conditions with multiple browsers
        ↓
5. [FAILING] Edge Function: index-marketplace-events
   - Should run on cron to sync blockchain → database
   - Currently failing due to missing indexer_state table
```

---

## Contracts Reference

| Contract | Address | Notes |
|----------|---------|-------|
| Marketplace V1 | `0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473` | Legacy |
| Marketplace V2 | `0x7626B51d7Dc02d4FFE15336fCF26BacEA2Ff6140` | Primary |
| TheOpenMarket | `0x8Aa4264b11dDceb272DE50CE5792D3B299845184` | External NFTs |

---

## Migrations to Run

### 1. Create indexer_state table (REQUIRED)
**File:** `supabase/migrations/20251216_create_indexer_state_and_cleanup.sql`

```sql
-- Run this in Supabase SQL Editor
CREATE TABLE IF NOT EXISTS indexer_state (
  id SERIAL PRIMARY KEY,
  indexer_name TEXT UNIQUE NOT NULL,
  last_processed_block BIGINT NOT NULL,
  last_updated TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_indexer_state_name ON indexer_state(indexer_name);

INSERT INTO indexer_state (indexer_name, last_processed_block, last_updated)
VALUES ('all_marketplace_events', 114690000, NOW())
ON CONFLICT (indexer_name) DO NOTHING;
```

### 2. Trigger Fix (ALREADY RUN - verify it exists)
**File:** `supabase/migrations/20251216_fix_sync_marketplace_items_trigger.sql`

Verify trigger exists:
```sql
SELECT tgname, tgrelid::regclass, tgenabled 
FROM pg_trigger 
WHERE tgname = 'trigger_sync_marketplace_items';
```

---

## Verification Queries

### Check if data is correct after listing
```sql
-- After listing an NFT, check nft_metadata
SELECT collection_address, token_id, is_listed, seller_address, marketplace_contract, price
FROM nft_metadata 
WHERE collection_address = '[CONTRACT_ADDRESS]' AND token_id = [TOKEN_ID];

-- Check marketplace_items
SELECT contract_address, token_id, seller_wallet_address, marketplace_contract, is_active, price
FROM marketplace_items 
WHERE contract_address = '[CONTRACT_ADDRESS]' AND token_id = [TOKEN_ID];
```

### Check for data inconsistencies
```sql
-- Find marketplace_items that don't match nft_metadata
SELECT mi.contract_address, mi.token_id, mi.is_active, nm.is_listed
FROM marketplace_items mi
LEFT JOIN nft_metadata nm ON mi.contract_address = nm.collection_address AND mi.token_id = nm.token_id
WHERE mi.is_active != COALESCE(nm.is_listed, false);
```

### Count active listings
```sql
SELECT COUNT(*) FROM marketplace_items WHERE is_active = true;
SELECT COUNT(*) FROM nft_metadata WHERE is_listed = true;
```

---

## Recovery Steps

### Step 1: Run Migration
Run `20251216_create_indexer_state_and_cleanup.sql` in Supabase SQL Editor

### Step 2: Test Edge Function
1. Go to Supabase Dashboard → Edge Functions
2. Find `index-marketplace-events`
3. Click "Invoke"
4. Check logs for success/errors

### Step 3: Verify Listings Sync
```sql
SELECT COUNT(*) FROM marketplace_items WHERE is_active = true;
```

### Step 4: Test New Listing
1. List an NFT on the marketplace
2. Check if it appears in your profile
3. Run verification queries above

---

## Files Modified

| File | Change | Status |
|------|--------|--------|
| `src/hooks/useMarketplace.ts` | Sets seller_address correctly | ✅ Working |
| `src/hooks/useMarketplaceEventListener.ts` | DISABLED to prevent race conditions | ✅ Disabled |
| `src/hooks/useContractSync.ts` | Preserves is_listed for existing NFTs | ✅ Fixed |
| `src/hooks/useSyncUserNFTs.ts` | Preserves is_listed for existing NFTs | ✅ Fixed |
| `supabase/migrations/20251216_fix_sync_marketplace_items_trigger.sql` | Fixed trigger | ⚠️ Verify it ran |
| `supabase/migrations/20251216_create_indexer_state_and_cleanup.sql` | Creates indexer_state | ❌ Needs to run |
| `supabase/functions/index-marketplace-events/index.ts` | Edge function | ⚠️ Deployed, but failing |

---

## Long-Term Fixes Needed

### 1. Re-enable Client-Side Event Listener (with fixes)
The listener should:
- Sort all events by block number before processing
- Use database-level locking or timestamps to prevent race conditions
- Skip updates if a newer update already exists

### 2. Edge Function Improvements
- Add proper error handling
- Log processed events for debugging
- Add retry logic for failed operations

### 3. Data Integrity Constraints
- Add database check constraints
- Consider using database triggers for all marketplace_items updates instead of frontend code

---

## Test User Reference

**Wallet:** `0xb38d03ec41c4381aa8df782903901ef1146dada7`  
**Test NFT:** `0xe433592c7fbb3d995dfbbcb6bc2ff0b73c76f7de` / Token ID: 4

---

## Questions to Investigate

1. Is the trigger actually firing when nft_metadata is updated?
2. Are there any other code paths that update marketplace_items directly?
3. Is the edge function cron schedule working correctly?
4. Are there RLS policies blocking any updates?

---

## Useful Diagnostic Scripts

Located in project root:
- `check-marketplace-status.mjs` - Check marketplace listing sync
- `check-listing-sync.mjs` - Verify listing synchronization
- `check-db-data.mjs` - Database integrity check
