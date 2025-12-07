# Floor Price Fix for Lumio Factory Collections

## Problem
The floor price for Lumio Factory collections was showing stale prices and NFTs when clicking the "Buy Floor" button. This happened because:

1. **No Auto-Refresh**: The inline `useQuery` for `marketplace_items` had no `refetchInterval`, causing data to become stale
2. **Inconsistent Refresh Behavior**: External marketplace items auto-refreshed every 2 minutes, but Lumio items didn't
3. **Cached Data**: When an NFT was delisted or sold, the UI would continue showing the old floor price until manually refreshed

## Solution

### 1. Created Dedicated Hook: `useLumioMarketplaceItems.ts`
New file: `src/hooks/useLumioMarketplaceItems.ts`

This hook provides:
- **Auto-refresh**: `refetchInterval: 2 * 60 * 1000` (every 2 minutes)
- **Window focus refresh**: `refetchOnWindowFocus: true`
- **Fresh data on mount**: `refetchOnMount: true`
- **Debug logging**: Console logs to track data fetching

Similar pattern to `useExternalMarketplaceItems.ts` for consistency.

#### Exported Functions:
```typescript
- useLumioMarketplaceItems() // All Lumio marketplace items
- useLumioCollectionMarketplaceItems(address) // Items for specific collection
- useLumioNFTMarketplaceListing(address, tokenId) // Single NFT listing
- useLumioCollectionFloorPrice(address) // Direct floor price query
```

### 2. Updated CollectionProfile.tsx
**File**: `src/pages/CollectionProfile.tsx`

**Changes:**
1. Import new hook: `import { useLumioCollectionMarketplaceItems } from "@/hooks/useLumioMarketplaceItems"`
2. Replace inline query with dedicated hook
3. Add debug logging to floor price calculation
4. Floor price now auto-refreshes every 2 minutes for both Lumio and External sources

**Before:**
```typescript
const { data: lumioMarketplaceItems = [] } = useQuery({
  queryKey: ['lumio-marketplace-items', collectionAddress],
  queryFn: async () => { /* ... */ },
  enabled: !!collectionAddress,
  staleTime: 60 * 1000, // ❌ No refetchInterval
});
```

**After:**
```typescript
const { data: lumioMarketplaceItems = [] } = useLumioCollectionMarketplaceItems(collectionAddress || '');
// ✅ Auto-refreshes every 2 minutes
// ✅ Refreshes on window focus
// ✅ Fresh data on mount
```

### 3. Enhanced External Marketplace Items Hook
**File**: `src/hooks/useExternalMarketplaceItems.ts`

Added:
- `refetchOnWindowFocus: true`
- `refetchOnMount: true`

Now matches the Lumio hook behavior for consistency.

## Technical Details

### Data Flow
1. **Lumio Factory Collections**: Query `marketplace_items` table
2. **External Collections**: Query `external_marketplace_items` table via RPC function
3. **Floor Calculation**: Compares both sources and picks the lowest price

### Floor Price Logic
```typescript
const externalFloor = externalMarketplaceItems
  .filter((item) => item.is_active)
  .sort((a, b) => parseFloat(a.price) - parseFloat(b.price))[0];

const lumioFloor = lumioMarketplaceItems[0]; // Already sorted by price ASC

// Pick the lower of the two
if (externalFloorPrice <= lumioFloorPrice && externalFloor) {
  return { calculatedFloorPrice: externalFloorPrice, floorListing: externalFloor, floorListingSource: 'external' };
} else if (lumioFloor) {
  return { calculatedFloorPrice: lumioFloorPrice, floorListing: lumioFloor, floorListingSource: 'lumio' };
}
```

### Buy Floor Button Logic
The button now correctly navigates based on source:

1. **External (with list_id)**: Opens `BuyNFTDialog` for direct purchase
2. **External (no list_id)**: Navigates to NFT detail page
3. **Lumio**: Navigates to NFT detail page at `/nft/{contract_address}/{token_id}`

## Testing

### Debug Logs
Check browser console for:
```
🔵 Fetching Lumio marketplace items for: 0x...
✅ Found X active Lumio listings: [...]
🔍 Calculating floor price for: 0x...
  External items: Y
  Lumio items: X
  External floor: Z
  Lumio floor: W
  ✅ Using Lumio floor: W
```

### Verification Steps
1. Open a Lumio Factory collection page
2. Check console for fetch logs
3. Wait 2 minutes → should see auto-refresh
4. Switch tabs → should see refetch on focus
5. Click "Buy Floor" → should navigate to correct NFT

## Benefits

✅ **Real-time accuracy**: Floor price updates every 2 minutes automatically
✅ **Consistent behavior**: Lumio and External sources now have identical refresh patterns
✅ **Better UX**: Window focus refresh ensures fresh data when users return
✅ **Debug visibility**: Console logs help track data fetching issues
✅ **Code maintainability**: Dedicated hook follows existing patterns

## Related Files
- `src/hooks/useLumioMarketplaceItems.ts` (NEW)
- `src/hooks/useExternalMarketplaceItems.ts` (UPDATED)
- `src/pages/CollectionProfile.tsx` (UPDATED)

## Database Tables
- `marketplace_items` - Lumio Factory collection listings
- `external_marketplace_items` - External/public collection listings

## Notes
- Price is stored in **G units** (not Wei) in `marketplace_items`
- External items use `collection_address` field
- Lumio items use `contract_address` field
- Both normalized to work with the same floor price calculation logic
