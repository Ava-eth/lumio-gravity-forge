# TheOpenMarket V2 Migration Plan

## Overview
Deploy TheOpenMarketV2 with collection offer support while keeping V1 fully operational for existing listings.

## Architecture (Same as Lumio Marketplace V1/V2 Pattern)

```
TheOpenMarket V1 (0x8Aa4264b11dDceb272DE50CE5792D3B299845184)
├── Existing listings remain active
├── Users can still buy/cancel/bid on V1 listings
└── NO collection offer support

TheOpenMarketV2 (NEW ADDRESS - to be deployed)
├── All V1 features (listings, auctions, offers)
├── ✅ NEW: Collection offer support
├── New listings directed here by default
└── Full backwards compatibility
```

## Database Schema Changes

### 1. Add `marketplace_contract` column to external marketplace tables

```sql
-- Already exists for nft_metadata, add to external_marketplace_items
ALTER TABLE external_marketplace_items 
ADD COLUMN IF NOT EXISTS marketplace_contract TEXT;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_external_marketplace_contract 
ON external_marketplace_items(marketplace_contract);

-- Backfill V1 listings
UPDATE external_marketplace_items
SET marketplace_contract = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184'
WHERE marketplace_name = 'openmarket' 
  AND marketplace_contract IS NULL;
```

## Frontend Integration Pattern

### 1. Update `src/config/contracts.ts`

```typescript
// TheOpenMarket V1 (Legacy - still active)
export const OPEN_MARKET_V1_CONFIG = {
  address: "0x8Aa4264b11dDceb272DE50CE5792D3B299845184",
  abi: [...] as const, // Current ABI
} as const;

// TheOpenMarket V2 (Default for new listings + collection offers)
export const OPEN_MARKET_V2_CONFIG = {
  address: "0xNEW_ADDRESS_AFTER_DEPLOY",
  abi: [...] as const, // V2 ABI with collection offers
} as const;

// Alias for convenience (points to V2 by default)
export const OPEN_MARKET_CONFIG = OPEN_MARKET_V2_CONFIG;
export const OPEN_MARKET_V1_ADDRESS = OPEN_MARKET_V1_CONFIG.address;
export const OPEN_MARKET_V2_ADDRESS = OPEN_MARKET_V2_CONFIG.address;
```

### 2. Marketplace Detection Pattern

```typescript
// Similar to useMarketplaceListings.ts pattern
const isV1Listing = nftData?.marketplace_contract?.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase();
const isV2Listing = nftData?.marketplace_contract?.toLowerCase() === OPEN_MARKET_V2_ADDRESS.toLowerCase();

const marketplaceAddress = isV1Listing ? OPEN_MARKET_V1_ADDRESS : OPEN_MARKET_V2_ADDRESS;
const marketplaceAbi = isV1Listing ? OPEN_MARKET_V1_CONFIG.abi : OPEN_MARKET_V2_CONFIG.abi;
```

### 3. Event Listener Updates

Update `useMarketplaceEventListener.ts` to listen to BOTH V1 and V2 contracts:

```typescript
// Query both contracts for Open Market events
const [omV1Listed, omV1Sold, omV2Listed, omV2Sold] = await Promise.all([
  publicClient.getLogs({
    address: OPEN_MARKET_V1_ADDRESS as `0x${string}`,
    event: parseAbiItem('event Listed(...)'),
    fromBlock, toBlock
  }),
  publicClient.getLogs({
    address: OPEN_MARKET_V1_ADDRESS as `0x${string}`,
    event: parseAbiItem('event Bought(...)'),
    fromBlock, toBlock
  }),
  publicClient.getLogs({
    address: OPEN_MARKET_V2_ADDRESS as `0x${string}`,
    event: parseAbiItem('event Listed(...)'),
    fromBlock, toBlock
  }),
  publicClient.getLogs({
    address: OPEN_MARKET_V2_ADDRESS as `0x${string}`,
    event: parseAbiItem('event Bought(...)'),
    fromBlock, toBlock
  }),
]);

// Combine and process with version detection
const allListed = [...omV1Listed, ...omV2Listed];
allListed.forEach(log => {
  const isV1Event = log.address.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase();
  const marketplaceContract = isV1Event ? OPEN_MARKET_V1_ADDRESS : OPEN_MARKET_V2_ADDRESS;
  // Store in DB...
});
```

### 4. Collection Offers Hook (V2 Only)

```typescript
// src/hooks/useOpenMarketCollectionOffers.ts
export function useOpenMarketCollectionOffers(collectionAddress?: string) {
  // Only query V2 contract for collection offers
  return useReadContract({
    address: OPEN_MARKET_V2_ADDRESS as `0x${string}`,
    abi: OPEN_MARKET_V2_CONFIG.abi,
    functionName: 'getCollectionOffers',
    args: collectionAddress ? [collectionAddress as `0x${string}`] : undefined,
    query: {
      enabled: !!collectionAddress,
      select: (data: any) => {
        const now = Math.floor(Date.now() / 1000);
        return data
          .filter((offer: any) => offer.active && offer.expiryTime > now)
          .sort((a: any, b: any) => Number(b.offerPrice ?? 0n) - Number(a.offerPrice ?? 0n));
      },
    },
  });
}
```

## Deployment Steps

### 1. Compile TheOpenMarketV2
```bash
npx hardhat compile
```

### 2. Deploy to Gravity Chain
```bash
PRIVATE_KEY="0x..." npx hardhat run scripts/deploy-open-market-v2.ts --network gravity
```

### 3. Update Contracts Config
Copy address and ABI to `src/config/contracts.ts`:
- Create `OPEN_MARKET_V2_CONFIG`
- Rename current `OPEN_MARKET_CONFIG` to `OPEN_MARKET_V1_CONFIG`
- Point `OPEN_MARKET_CONFIG` alias to V2

### 4. Apply Database Migration
```bash
psql -U postgres -d lumio_db -f migrations/add_open_market_v2.sql
```

### 5. Update Event Listeners
Modify `useMarketplaceEventListener.ts` to query both V1 and V2 contracts

### 6. Update UI Components
- **CollectionOffersTab.tsx**: Add check for external collections (show only on V2 collections)
- **ExternalNFTPage.tsx**: Show collection offers tab for V2-listed collections
- **ListNFT dialogs**: Default to V2 for new listings

### 7. Update StatsHelper Contract (Optional)
If using CollectionStatsHelper, add V2 marketplace address:
```solidity
function setOpenMarketplaceV2(address _openMarketplaceV2) external onlyOwner {
    openMarketplaceV2 = _openMarketplaceV2;
}
```

## User Migration Strategy

### Auto-Migration (Recommended)
- **New listings**: Direct to V2 by default
- **Existing V1 listings**: 
  - Remain active on V1
  - Users can delist and re-list on V2 to access collection offers
  - No forced migration required

### UI Indicators
Show users which marketplace version their NFT is listed on:
```tsx
{nftData?.marketplace_contract?.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase() && (
  <Badge variant="outline">Listed on V1 (No Collection Offers)</Badge>
)}
```

## Testing Checklist

- [ ] Deploy TheOpenMarketV2 to Gravity testnet/mainnet
- [ ] Verify contract on block explorer
- [ ] Update `src/config/contracts.ts` with V2 address and ABI
- [ ] Test listing on V2 contract
- [ ] Test collection offer creation on V2
- [ ] Test collection offer acceptance
- [ ] Verify V1 listings still visible and functional
- [ ] Verify event listener captures both V1 and V2 events
- [ ] Test buy/sell/cancel on both V1 and V2 listings
- [ ] Verify database stores correct `marketplace_contract` version

## Rollback Plan

If issues arise:
1. Point `OPEN_MARKET_CONFIG` back to V1
2. V2 listings remain accessible at V2 address
3. Users with V2 listings can delist and re-list on V1
4. No data loss - both contracts remain operational

## Key Differences from Lumio Marketplace V1/V2

| Aspect | Lumio Marketplace | TheOpenMarket |
|--------|-------------------|---------------|
| **Factory Integration** | V2 has multi-factory support via `addFactory()` | N/A - external collections only |
| **Collection Whitelisting** | All factory collections auto-allowed | Requires manual verification via `verifyCollection()` |
| **Listing Fees** | None | 2 G listing fee on both V1 and V2 |
| **Auction Support** | V2 has simplified auctions | Both V1 and V2 have full auction support |
| **Escrow Pattern** | Both use escrow | Both use escrow |

## Success Metrics

After migration:
- [ ] All V1 listings still functional (buy/cancel/bid)
- [ ] V2 listings working with collection offers
- [ ] Event listener captures dual-marketplace activity
- [ ] Database correctly tags V1 vs V2 listings
- [ ] UI shows unified view of both marketplaces
- [ ] No user-reported issues with V1 listings
- [ ] Collection offers feature available on external collections (V2 only)

## Timeline

- **Day 1**: Deploy TheOpenMarketV2 contract
- **Day 2**: Update frontend config and event listeners
- **Day 3**: Apply database migrations
- **Day 4**: Update UI components and test thoroughly
- **Day 5**: Monitor for issues, address any edge cases
- **Week 2+**: Gradually encourage V1 users to migrate to V2 for collection offer access
