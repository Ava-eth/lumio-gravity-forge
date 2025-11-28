# Profile Page Performance Optimization Plan

## Current Situation Analysis

### ✅ What's Already Working (Homepage Pattern)
The **homepage/Collections page** uses:
1. **Database-first approach**: `useAllMarketplaceListingsFast()` queries `nft_enriched_view`
2. **Single query**: One database call returns ALL NFT data + marketplace status
3. **No blockchain calls**: Pure database, instant load (~200-500ms)
4. **View-based**: `nft_enriched_view` joins `nft_metadata` + `external_marketplace_items` + `marketplace_items`

**Result**: Homepage loads 100+ NFTs in <1 second ✅

---

### ❌ What's Broken (Profile Page Pattern)
The **Profile page** currently uses:
1. **Three-way hybrid**: `useUserNFTsEnrichedFast()` + `useUserNFTsEnriched()` + `useWalletNFTs()`
2. **Blockchain fallback**: `useWalletNFTs()` still scans blockchain for "missing" NFTs
3. **Legacy code**: Maintains old hooks as fallback

**Problems**:
- Line 183: `useWalletNFTs(targetAddress)` - **BLOCKCHAIN SCANNER** (100+ RPC calls)
- Line 219: Combines enriched + legacy NFTs (adds complexity)
- Fallback logic causes unnecessary blockchain calls even when DB has data

**Result**: Profile loads same NFTs in 10-30 seconds ❌

---

## Root Cause Analysis

### Why Profile Is Slower Than Homepage

| Feature | Homepage | Profile Page |
|---------|----------|--------------|
| **Primary Hook** | `useAllMarketplaceListingsFast()` | `useUserNFTsEnrichedFast()` |
| **Data Source** | `nft_enriched_view` | `nft_enriched_view` |
| **Blockchain Calls** | ❌ None | ✅ **useWalletNFTs() as fallback** |
| **NFT Scope** | All marketplace listings | User-owned NFTs (by owner_address) |
| **Performance** | ~500ms | 10-30 seconds |

**The Issue**: Profile page has `useWalletNFTs()` still active (Line 183), which triggers blockchain scanning even though `useUserNFTsEnrichedFast()` should be sufficient.

---

## Optimization Plan

### Phase 1: Remove Blockchain Fallback ✅ (EASY - 30 minutes)

**Goal**: Make Profile page use ONLY database queries like homepage does.

#### Changes Required:

**1. Remove `useWalletNFTs()` hook from Profile.tsx**
```typescript
// ❌ REMOVE THIS (Line 183)
const { nfts: legacyWalletNFTs, loading: isLoadingLegacy, refetch: refetchLegacy } = useWalletNFTs(targetAddress);

// ❌ REMOVE fallback logic (Lines 219-244)
const walletNFTs = useMemo(() => {
  const enrichedToUse = enrichedNFTsFast.length > 0 ? enrichedNFTsFast : enrichedNFTs;
  const enrichedIds = new Set(enrichedToUse.map((nft) => `${nft.collection_address.toLowerCase()}-${nft.token_id}`));
  const uniqueLegacyNFTs = legacyWalletNFTs.filter(...);
  const legacyAsEnriched = uniqueLegacyNFTs.map(...);
  return [...enrichedToUse, ...legacyAsEnriched];
}, [enrichedNFTsFast, enrichedNFTs, legacyWalletNFTs, targetAddress]);

// ✅ REPLACE WITH
const walletNFTs = enrichedNFTsFast; // Direct assignment, no blockchain fallback
```

**2. Remove redundant `useUserNFTsEnriched()` hook**
```typescript
// ❌ REMOVE THIS (Line 192-196) - redundant fallback
const {
  data: enrichedNFTs = [],
  isLoading: isLoadingEnriched,
  refetch: refetchEnriched,
} = useUserNFTsEnriched(targetAddress);

// ✅ KEEP ONLY
const {
  data: enrichedNFTsFast = [],
  isLoading: isLoadingEnrichedFast,
  refetch: refetchEnrichedFast,
} = useUserNFTsEnrichedFast(targetAddress);
```

**3. Update loading state**
```typescript
// ❌ OLD (combines multiple loading states)
const isLoadingNFTs = isLoadingLegacy || isLoadingEnriched || isLoadingEnrichedFast;

// ✅ NEW (only one loading state)
const isLoadingNFTs = isLoadingEnrichedFast;
```

**4. Update refetch functions**
```typescript
// ❌ OLD (multiple refetch calls)
const refetchAllNFTs = () => {
  refetchEnrichedFast();
  refetchEnriched();
  refetchLegacy();
};

// ✅ NEW (single refetch)
const refetchAllNFTs = () => {
  refetchEnrichedFast();
};
```

**Expected Result**: Profile page loads in ~500ms like homepage ✅

---

### Phase 2: Ensure Database Completeness ✅ (MEDIUM - 1-2 hours)

**Goal**: Verify that `nft_metadata` table contains ALL Lumio Factory NFTs.

#### Verification Steps:

**1. Check if nft_metadata has all user NFTs**
```sql
-- Count NFTs in nft_metadata for a test user
SELECT COUNT(*) FROM nft_metadata 
WHERE owner_address = '0xYourTestWallet';

-- Compare with blockchain (manually via contract)
-- If counts don't match, database is incomplete
```

**2. Verify event listener coverage**

Check `useMarketplaceEventListener.ts`:
- ✅ NFTListed events → inserts into nft_metadata
- ✅ NFTSold events → updates owner_address in nft_metadata
- ✅ Transfer events → updates owner_address

**If missing**: Event listener should also listen for `Transfer` events on ALL Lumio Factory collections.

**3. Add missing NFTs sync**

If `nft_metadata` is incomplete:
```typescript
// Option A: One-time sync script (run in terminal)
// Similar to sync_marketplace_direct.mjs

// Option B: Add "Sync NFTs" button in Profile page
// Triggers useContractSync() which we already migrated
```

**Current Status**: We already have `useContractSync.ts` migrated to use `nft_metadata` ✅

---

### Phase 3: Add Bulk Sync Function (OPTIONAL - 1 hour)

**Goal**: Add manual sync button for users to refresh their NFTs from blockchain.

#### Implementation:

**1. Create sync hook**
```typescript
// src/hooks/useSyncUserNFTs.ts
export const useSyncUserNFTs = (walletAddress: string) => {
  const syncNFTs = async () => {
    // Get all Lumio Factory collections
    const { data: collections } = await supabase
      .from('user_contracts')
      .select('contract_address');
    
    // For each collection, sync NFTs owned by this wallet
    for (const collection of collections) {
      await syncCollectionForUser(collection.contract_address, walletAddress);
    }
  };
  
  return { syncNFTs };
};
```

**2. Add sync button in Profile page**
```tsx
<Button onClick={() => syncNFTs()} variant="outline">
  <RefreshIcon /> Sync NFTs from Blockchain
</Button>
```

**Use Case**: For newly minted NFTs that haven't been indexed yet.

---

### Phase 4: Update nft_enriched_view (ALREADY DONE ✅)

The view already exists and joins:
- `nft_metadata` (NFT ownership + metadata)
- `external_marketplace_items` (OpenMarket listings)

**Potential Enhancement**: Also join `marketplace_items` (Lumio Marketplace)?

#### Check Current View:
```sql
-- From 20251128_nft_enriched_view_for_performance.sql
CREATE VIEW nft_enriched_view AS
SELECT 
  nm.*,
  em.* as marketplace_data
FROM nft_metadata nm
LEFT JOIN external_marketplace_items em 
  ON nm.collection_address = em.collection_address 
  AND nm.token_id::text = em.token_id
  AND em.is_active = true;
```

**Missing**: `marketplace_items` table (for Lumio Factory marketplace)

#### Enhanced View (If Needed):
```sql
DROP VIEW IF EXISTS nft_enriched_view;

CREATE VIEW nft_enriched_view AS
SELECT 
  nm.*,
  -- External marketplace (OpenMarket)
  em.id as external_marketplace_id,
  em.price as external_price,
  em.is_active as external_is_active,
  -- Internal marketplace (Lumio Factory)
  mi.id as lumio_marketplace_id,
  mi.price as lumio_price,
  mi.is_active as lumio_is_active,
  -- Computed: is NFT listed anywhere?
  CASE 
    WHEN em.is_active = true OR mi.is_active = true THEN true 
    ELSE false 
  END as has_active_listing,
  -- Computed: best price
  COALESCE(
    NULLIF(em.price, 0),
    NULLIF(mi.price, 0),
    nm.price
  ) as effective_price
FROM nft_metadata nm
LEFT JOIN external_marketplace_items em 
  ON nm.collection_address = em.collection_address 
  AND nm.token_id::text = em.token_id
  AND em.is_active = true
LEFT JOIN marketplace_items mi
  ON nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
  AND mi.is_active = true;
```

---

## Implementation Timeline

### ✅ Phase 1: Remove Blockchain Fallback (30 minutes)
1. Remove `useWalletNFTs()` from Profile.tsx
2. Remove `useUserNFTsEnriched()` fallback
3. Simplify `walletNFTs` to directly use `enrichedNFTsFast`
4. Update loading states
5. Test profile page loads fast

**Expected Result**: Profile loads in <1 second ✅

---

### ✅ Phase 2: Verify Database Completeness (1-2 hours)
1. Query test wallet's nft_metadata count
2. Compare with blockchain count
3. If incomplete, run one-time sync
4. Verify event listener handles all events

**Expected Result**: nft_metadata has 100% of user NFTs ✅

---

### 🔧 Phase 3: Add Sync Button (1 hour) - OPTIONAL
1. Create `useSyncUserNFTs` hook
2. Add "Sync NFTs" button to profile
3. Show sync progress
4. Invalidate React Query cache after sync

**Expected Result**: Users can manually refresh if needed

---

### 🔧 Phase 4: Enhance View (1 hour) - IF NEEDED
1. Check if `marketplace_items` join is needed
2. Update `nft_enriched_view` to include both marketplaces
3. Test that Listed tab shows correct data

**Expected Result**: All marketplace data in one view

---

## Risk Assessment

### ✅ Low Risk Changes
- **Phase 1**: Removing blockchain fallback (just using existing fast hook)
- **Phase 2**: Verification only (no code changes)

### ⚠️ Medium Risk Changes
- **Phase 3**: Adding sync function (edge cases with rate limits)
- **Phase 4**: Changing database view (must test thoroughly)

---

## Testing Checklist

### Before Deployment
- [ ] Profile page loads in <1 second
- [ ] NFTs display correctly (images, names, descriptions)
- [ ] Listed/Unlisted status accurate
- [ ] Switching between tabs (NFTs/Listed/Collections) is instant
- [ ] Real-time updates work (when NFT is bought/sold)
- [ ] No console errors about missing data

### After Deployment
- [ ] Test with wallets that have 1 NFT
- [ ] Test with wallets that have 50+ NFTs
- [ ] Test with wallets that have 0 NFTs
- [ ] Test marketplace listing/delisting updates view
- [ ] Monitor Supabase query performance
- [ ] Check no spike in RPC calls

---

## Comparison: Before vs After

| Metric | Before (Current) | After (Optimized) |
|--------|------------------|-------------------|
| **Load Time** | 10-30 seconds | <1 second |
| **RPC Calls** | 100+ per page load | 0 per page load |
| **Database Queries** | 3 (enriched + enrichedFast + fallback) | 1 (enrichedFast only) |
| **User Experience** | Blank page, then slow load | Instant display |
| **Code Complexity** | 3 hooks + merge logic | 1 hook, direct use |

---

## Key Decisions Needed

### ❓ Question 1: Remove blockchain fallback completely?
**Recommendation**: ✅ YES
- Homepage doesn't have blockchain fallback and works perfectly
- Database is synced via event listeners
- If NFT is missing, user can manually sync

**Alternative**: Keep "Sync from Blockchain" button for edge cases

---

### ❓ Question 2: Update nft_enriched_view to include marketplace_items?
**Current**: View only joins `external_marketplace_items`
**Issue**: Lumio Factory marketplace listings might not show

**Recommendation**: ✅ YES, add marketplace_items join
- Ensures "Listed" tab shows both marketplace types
- Single source of truth for all listings

---

### ❓ Question 3: Add manual sync button?
**Recommendation**: ⚠️ OPTIONAL
- Good for newly minted NFTs
- Good UX for power users
- But adds UI complexity

**Alternative**: Rely on event listener auto-sync (already works)

---

## Summary

### The Fix (Simple Version)

**Problem**: Profile page uses blockchain fallback (`useWalletNFTs`) even though database has the data.

**Solution**: Remove blockchain fallback, use ONLY `useUserNFTsEnrichedFast()` (same as homepage pattern).

**Expected Result**: Profile page loads 50x faster (from 10-30s → <1s).

### Files to Change
1. **src/pages/Profile.tsx** (Lines 183-244)
   - Remove `useWalletNFTs()` hook
   - Remove `useUserNFTsEnriched()` fallback
   - Simplify `walletNFTs` to direct assignment
   - Update loading states

2. **OPTIONAL: supabase/migrations/new_nft_enriched_view.sql**
   - Add `marketplace_items` join
   - Ensure both marketplaces are covered

### Time Estimate
- **Phase 1 (Critical)**: 30 minutes
- **Phase 2 (Verification)**: 1-2 hours
- **Phase 3 (Sync button)**: 1 hour (optional)
- **Phase 4 (View update)**: 1 hour (if needed)

**Total**: 2-4 hours for complete optimization

---

## Next Steps

1. **Review this plan** - Confirm approach is correct
2. **Proceed with Phase 1** - Remove blockchain fallback
3. **Test on dev** - Verify profile loads fast
4. **Deploy to production** - Monitor performance
5. **Add sync button** - If users report missing NFTs

Ready to proceed? 🚀
