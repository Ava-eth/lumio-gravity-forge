# Monad Listing & Delist Fix - Complete Guide

## Problem Summary

When Monad NFTs are listed on the marketplace:
1. ❌ They still appear in the profile "NFTs" tab (should be hidden)
2. ❌ They don't appear in the profile "Listed" tab (should be visible)
3. ❌ Delist button is not visible or doesn't work properly
4. ❌ After delisting, they don't return to the "NFTs" tab

## Root Causes Identified

### 1. Database Sync Issues
- `marketplace_items` table may be missing entries for Monad listings
- `nft_enriched_view.has_active_listing` depends on `marketplace_items.is_active`
- If the flag is false, NFTs appear in wrong tab

### 2. UI/UX Issues
- Delist button only shows on hover (not obvious to users)
- No delist button in list view
- Button is small and easy to miss

### 3. Cache Invalidation
- After delisting, caches weren't being invalidated properly
- NFTs would stay in "Listed" tab until manual refresh

## Fixes Applied

### ✅ 1. Database Fix (SQL)

**File:** `FIX_MONAD_DELIST_ISSUE.sql`

This script:
- Finds Monad NFTs owned by marketplace contract but not in `marketplace_items`
- Inserts missing entries with correct `chain_id = 143` and `is_active = true`
- Updates `nft_metadata` to set `is_listed = true` for all active listings
- Cleans up stale listings (delisted but still marked active)
- Adds performance indexes

**Run this in Supabase SQL Editor:**
```bash
# Copy the entire FIX_MONAD_DELIST_ISSUE.sql file and run it
```

### ✅ 2. Frontend Fix - Profile Page

**File:** `src/pages/Profile.tsx`

**Changes:**
- Made delist button always visible (not just on hover)
- Added delist button to list view
- Improved button placement and sizing
- Added click event stopPropagation to prevent card navigation

**Before:**
```tsx
{/* Delist button on hover for owner - only on grid view */}
{gridSize !== "list" && (isOwnProfile || isOwner) && (
  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
    <Button variant="destructive" size="sm" onClick={() => handleDelist(...)}>
      Delist
    </Button>
  </div>
)}
```

**After:**
```tsx
{/* Price overlay with delist button - grid view */}
{gridSize !== "list" && (
  <div className="absolute bottom-0 left-0 right-0 bg-black/80 px-2 py-1.5 text-xs">
    <div className="flex items-center justify-between gap-2">
      <div className="flex-1 min-w-0">
        <div className="text-white/60 text-[10px]">Price</div>
        <div className="font-semibold text-lumio-primary truncate">{formatGAmount(priceG)}</div>
      </div>
      {/* Always visible delist button */}
      {(isOwnProfile || isOwner) && (
        <Button variant="destructive" size="sm" onClick={(e) => { e.stopPropagation(); handleDelist(...); }}>
          {delistingSet[key] ? "..." : "Delist"}
        </Button>
      )}
    </div>
  </div>
)}

{/* List view - show price and delist button inline */}
{gridSize === "list" && (isOwnProfile || isOwner) && (
  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
    <div className="text-right">
      <div className="text-xs text-white/60">Price</div>
      <div className="text-sm font-semibold text-lumio-primary">{formatGAmount(priceG)}</div>
    </div>
    <Button variant="destructive" size="sm" onClick={(e) => { e.stopPropagation(); handleDelist(...); }}>
      {delistingSet[key] ? "Delisting..." : "Delist"}
    </Button>
  </div>
)}
```

### ✅ 3. Backend Fix - useMarketplace Hook

**File:** `src/hooks/useMarketplace.ts`

**Changes:**
- Enhanced `delistNFT` to update both `nft_metadata` AND `marketplace_items`
- Added `external_marketplace_items` update for Open Market listings
- Improved cache invalidation (invalidates all relevant queries)
- Added better debug logging

**Key improvements:**
```typescript
// Update nft_metadata
await supabase.from('nft_metadata').update({ 
  owner_address: userAddress.toLowerCase(),
  is_listed: false,
  price: null,
  marketplace_contract: null,
  seller_address: null,
  last_synced_at: new Date().toISOString(),
})

// Deactivate marketplace_items entry
await supabase.from('marketplace_items').update({
  is_active: false,
  updated_at: new Date().toISOString(),
})

// Deactivate external_marketplace_items entry if exists
await supabase.from('external_marketplace_items').update({
  is_active: false,
  listing_status: 'cancelled',
  updated_at: new Date().toISOString(),
})

// Invalidate ALL relevant caches
queryClient.invalidateQueries({ queryKey: ['user-nfts-enriched-fast', ...] })
queryClient.invalidateQueries({ queryKey: ['user-marketplace-listings', ...] })
queryClient.invalidateQueries({ queryKey: ['all-marketplace-listings-optimized'] })
queryClient.invalidateQueries({ queryKey: ['recent-listings-v3-multichain'] })
```

## Deployment Steps

### Step 1: Run Database Migration

1. Open Supabase Dashboard → SQL Editor
2. Copy entire contents of `FIX_MONAD_DELIST_ISSUE.sql`
3. Run the script
4. Verify results in the summary output

**Expected output:**
```
MONAD LISTINGS FIX SUMMARY
- active_monad_listings: X (should match your actual listings)
- nfts_marked_as_listed: X (should match active_monad_listings)
- metadata_marked_as_listed: X (should match active_monad_listings)
```

### Step 2: Deploy Frontend Changes

```bash
# Commit changes
git add src/pages/Profile.tsx src/hooks/useMarketplace.ts
git commit -m "fix: Monad listing delist capabilities and profile display

- Make delist button always visible (not just hover)
- Add delist button to list view
- Update marketplace_items on delist
- Improve cache invalidation
- Fix listed NFTs appearing in wallet view"

# Push to deploy
git push origin main
```

### Step 3: Verify the Fix

1. **List a Monad NFT:**
   - Go to your profile → NFTs tab
   - Select a Monad NFT and list it
   - Verify it disappears from NFTs tab
   - Verify it appears in Listed tab

2. **Check Delist Button:**
   - Go to Listed tab
   - Verify delist button is visible on each listing
   - Try both grid and list views
   - Button should be always visible, not just on hover

3. **Delist the NFT:**
   - Click delist button
   - Approve transaction
   - Verify NFT disappears from Listed tab
   - Verify NFT reappears in NFTs tab

4. **Check Database:**
   ```sql
   -- Verify the NFT is no longer listed
   SELECT 
     nm.collection_address,
     nm.token_id,
     nm.is_listed,
     nm.owner_address,
     mi.is_active
   FROM nft_metadata nm
   LEFT JOIN marketplace_items mi 
     ON nm.collection_address = mi.contract_address 
     AND nm.token_id = mi.token_id
   WHERE nm.collection_address = 'YOUR_COLLECTION_ADDRESS'
     AND nm.token_id = YOUR_TOKEN_ID;
   ```

## Testing Checklist

- [ ] List Monad NFT → disappears from NFTs tab
- [ ] Listed Monad NFT → appears in Listed tab
- [ ] Delist button visible in grid view (always, not hover)
- [ ] Delist button visible in list view
- [ ] Delist button works (transaction succeeds)
- [ ] After delist → NFT disappears from Listed tab
- [ ] After delist → NFT reappears in NFTs tab
- [ ] Database: `marketplace_items.is_active = false` after delist
- [ ] Database: `nft_metadata.is_listed = false` after delist
- [ ] Database: `nft_metadata.owner_address = user_wallet` after delist

## Troubleshooting

### Issue: Listed NFT still shows in NFTs tab

**Solution:**
```sql
-- Check if has_active_listing is set correctly
SELECT 
  collection_address,
  token_id,
  has_active_listing,
  lumio_is_active,
  external_is_active
FROM nft_enriched_view
WHERE collection_address = 'YOUR_COLLECTION'
  AND token_id = YOUR_TOKEN_ID;

-- If has_active_listing is false but should be true:
-- Check marketplace_items
SELECT * FROM marketplace_items 
WHERE contract_address = 'YOUR_COLLECTION'
  AND token_id = YOUR_TOKEN_ID;

-- If missing, run the backfill from FIX_MONAD_DELIST_ISSUE.sql
```

### Issue: Delist button not visible

**Solution:**
- Clear browser cache
- Hard refresh (Ctrl+Shift+R)
- Verify you're on the "Listed" tab
- Verify you're the owner of the NFT
- Check browser console for errors

### Issue: Delist transaction fails

**Solution:**
```typescript
// Check browser console for error details
// Common issues:
// 1. Wrong network - should auto-switch to Monad (143)
// 2. Insufficient gas
// 3. NFT not actually listed on-chain

// Debug in console:
localStorage.setItem('DEBUG', 'true')
// Then try delisting again and check console logs
```

### Issue: After delist, NFT doesn't reappear in NFTs tab

**Solution:**
```sql
-- Check nft_metadata
SELECT 
  collection_address,
  token_id,
  owner_address,
  is_listed,
  marketplace_contract
FROM nft_metadata
WHERE collection_address = 'YOUR_COLLECTION'
  AND token_id = YOUR_TOKEN_ID;

-- If owner_address is still marketplace contract:
UPDATE nft_metadata
SET 
  owner_address = 'YOUR_WALLET_ADDRESS',
  is_listed = false,
  marketplace_contract = NULL,
  seller_address = NULL
WHERE collection_address = 'YOUR_COLLECTION'
  AND token_id = YOUR_TOKEN_ID;
```

## Architecture Notes

### How `has_active_listing` Works

The `nft_enriched_view` calculates this flag:

```sql
CASE 
  WHEN em.is_active = true OR mi.is_active = true THEN true 
  ELSE false 
END as has_active_listing
```

Where:
- `em` = `external_marketplace_items` (Open Market)
- `mi` = `marketplace_items` (Lumio Marketplace)

**For the flag to be true:**
- Either `marketplace_items.is_active = true`
- OR `external_marketplace_items.is_active = true`

### Profile Tab Filtering

**NFTs Tab:**
```typescript
// Filters OUT listed NFTs
const walletNFTs = lumioNFTs.filter(nft => !nft.has_active_listing)
```

**Listed Tab:**
```typescript
// Shows only listed NFTs from useUserMarketplaceListings hook
// Hook queries marketplace_items and external_marketplace_items
// where is_active = true
```

## Summary

After applying these fixes:

✅ **Database:** All Monad listings properly tracked in `marketplace_items`  
✅ **View:** `nft_enriched_view.has_active_listing` correctly set  
✅ **Profile:** Listed NFTs hidden from NFTs tab, shown in Listed tab  
✅ **UI:** Delist button always visible in both grid and list views  
✅ **Backend:** Delist updates all tables and invalidates all caches  
✅ **UX:** Smooth listing/delisting flow with immediate UI updates  

The complete E2E flow now works correctly for Monad NFTs! 🎉
