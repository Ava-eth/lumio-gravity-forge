# NFT Metadata Optimization Plan

## ✅ COMPLETED - December 28, 2025

### Changes Made

1. **Created `useGravityNFTsWithListings` hook** ([src/hooks/useGravityNFTsWithListings.ts](src/hooks/useGravityNFTsWithListings.ts))
   - Fetches NFT metadata from Gravity Explorer API (FREE, always accurate)
   - Joins with `marketplace_items` for listing status
   - Replaces `useUserNFTsEnrichedFast` which used `nft_enriched_view`

2. **Updated Profile.tsx**
   - Now uses `useGravityNFTsWithListings` instead of `useUserNFTsEnrichedFast`
   - Removed dependency on `useSyncUserNFTs`, `useIndexerNFTs`
   - Simplified NFT display logic

3. **Updated GravityCollectibles.tsx**
   - Now uses `useGravityWalletNFTs` from Gravity Explorer
   - Removed dependency on custom indexer

### What Still Uses nft_metadata (Low Priority to Fix)

These hooks still write to `nft_metadata` but aren't needed for display:
- `useContractEventListeners.ts` - updates `is_listed`, `owner_address` on events
- `useMarketplace.ts` - updates listing status on list/delist
- `useContractSync.ts` - syncs NFT data

These writes are now **redundant** because:
- Ownership → Gravity API
- Listing status → `marketplace_items` table

### Next Steps

1. **Delete the data** - Run the SQL script:
   ```sql
   TRUNCATE TABLE nft_metadata;
   DROP VIEW IF EXISTS nft_enriched_view;
   ```

2. **Optional cleanup** - Remove writes to `nft_metadata` in event listeners
   (Low priority - doesn't affect performance, just wastes a few DB writes)

---

## Original Analysis (kept for reference)
```
GET /addresses/{wallet}/nft - All NFTs owned by wallet
GET /tokens/{collection}/instances/{tokenId} - Single NFT with metadata

Returns:
- name, description, image_url
- attributes (traits)
- owner address
- collection info (name, symbol, total_supply)
```

## What We ACTUALLY Need to Store

### ✅ KEEP: `marketplace_items` table
Stores listing data that Gravity doesn't have:
- price
- seller_address  
- is_active
- listing_type (fixed_price/auction)
- listed_at, sold_at

### ✅ KEEP: `external_marketplace_items` table
Same for OpenMarket listings

### ❌ REMOVE: Most `nft_metadata` rows
Only keep rows that have `is_listed = true` (for the view to work during transition)

## Migration Steps

### Phase 1: Stop Writing New Records
1. Remove `sync-nft-metadata` calls after minting
2. Remove `useSyncUserNFTs` button or make it only sync listed NFTs
3. Update event listeners to NOT create nft_metadata entries

### Phase 2: Update Hooks to Use Gravity API
Replace `nft_metadata` queries with Gravity API calls:

| Current | New |
|---------|-----|
| `useUserNFTsEnrichedFast` | `useGravityWalletNFTs` + JOIN marketplace_items |
| `useCollectionNFTs` | `getCollectionNFTs()` + JOIN marketplace_items |
| `useNFTMetadata` | `getNFTInstance()` |

### Phase 3: Clean Up Database
```sql
-- Delete non-listed NFT metadata (after hooks are updated)
DELETE FROM nft_metadata 
WHERE is_listed = false 
AND id NOT IN (
  SELECT nm.id FROM nft_metadata nm
  JOIN marketplace_items mi ON nm.collection_address = mi.contract_address 
    AND nm.token_id = mi.token_id AND mi.is_active = true
);
```

### Phase 4: Simplify `nft_enriched_view`
Change from:
```sql
SELECT * FROM nft_metadata 
LEFT JOIN marketplace_items...
```
To just querying `marketplace_items` directly (metadata comes from Gravity at display time)

## Performance Comparison

| Operation | Current (Supabase) | New (Gravity API) |
|-----------|-------------------|-------------------|
| Get user's NFTs | ~200ms (82k row table) | ~150ms (indexed blockchain) |
| Get single NFT | ~50ms | ~100ms |
| Get listed NFTs | ~100ms | ~80ms (smaller table) |
| Storage cost | $$ (82k rows) | $0 |

## Benefits
1. **Faster queries** - smaller tables, no duplication
2. **Lower costs** - less Supabase storage
3. **Always accurate** - Gravity is source of truth for ownership
4. **Simpler architecture** - fewer moving parts

## Risks & Mitigations
- **Gravity API downtime**: Cache recent queries in IndexedDB
- **Rate limits**: Gravity has generous limits, batch requests if needed
- **Migration complexity**: Do it in phases, keep old code working

## Implementation Priority

1. **High**: Stop syncing non-listed NFTs (immediate cost savings)
2. **Medium**: Update profile page to use Gravity API
3. **Low**: Clean up old nft_metadata records
4. **Low**: Remove nft_enriched_view dependency

---

## Quick Win: Stop the Bleeding

Update these files to stop creating unnecessary nft_metadata:

1. `src/hooks/useSyncUserNFTs.ts` - Remove or disable
2. `src/hooks/useContractSync.ts` - Only sync listed NFTs
3. `supabase/functions/sync-nft-metadata` - Only for listed NFTs
4. `src/components/nft/PublicCollectionMintInterface.tsx` - Don't sync after mint
