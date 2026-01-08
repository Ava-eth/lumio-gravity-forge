# TheOpenMarket V2 Frontend Integration Guide

## Quick Reference: Adding V1/V2 Support to Existing Code

### 1. Update `src/config/contracts.ts`

```typescript
// TheOpenMarket V1 (Legacy - at 0x8Aa4264b11dDceb272DE50CE5792D3B299845184)
export const OPEN_MARKET_V1_CONFIG = {
  address: "0x8Aa4264b11dDceb272DE50CE5792D3B299845184",
  abi: [...] as const, // Current OPEN_MARKET_CONFIG abi
} as const;

// TheOpenMarket V2 (NEW - deployed address from script)
export const OPEN_MARKET_V2_CONFIG = {
  address: "0xNEW_V2_ADDRESS_HERE", // ⚠️ Replace after deployment
  abi: [...] as const, // Copy from artifacts/contracts/TheOpenMarketV2.sol/TheOpenMarketV2.json
} as const;

// Aliases for convenience
export const OPEN_MARKET_CONFIG = OPEN_MARKET_V2_CONFIG; // Default to V2
export const OPEN_MARKET_V1_ADDRESS = OPEN_MARKET_V1_CONFIG.address;
export const OPEN_MARKET_V2_ADDRESS = OPEN_MARKET_V2_CONFIG.address;
export const OPEN_MARKET_ABI = OPEN_MARKET_V2_CONFIG.abi;
export const OPEN_MARKET_V1_ABI = OPEN_MARKET_V1_CONFIG.abi;
```

### 2. Create Hook for Collection Offers (V2 only)

**File: `src/hooks/useOpenMarketCollectionOffers.ts`**

```typescript
import { useReadContract } from 'wagmi';
import { OPEN_MARKET_V2_CONFIG } from '@/config/contracts';

export function useOpenMarketCollectionOffers(collectionAddress?: string) {
  return useReadContract({
    address: OPEN_MARKET_V2_CONFIG.address as `0x${string}`,
    abi: OPEN_MARKET_V2_CONFIG.abi,
    functionName: 'getCollectionOffers',
    args: collectionAddress ? [collectionAddress as `0x${string}`] : undefined,
    query: {
      enabled: !!collectionAddress,
      refetchInterval: 15000,
      select: (data: any) => {
        const now = Math.floor(Date.now() / 1000);
        return data
          .filter((offer: any) => 
            offer.active && 
            Number(offer.expiresAt) > now &&
            Number(offer.quantity) > 0
          )
          .sort((a: any, b: any) => 
            Number(b.offerPrice ?? 0n) - Number(a.offerPrice ?? 0n)
          );
      },
    },
  });
}

export function useMakeOpenMarketCollectionOffer() {
  const { writeContract } = useWriteContract();
  
  return async (collection: string, quantity: number, duration: number, offerPrice: bigint) => {
    return writeContract({
      address: OPEN_MARKET_V2_CONFIG.address as `0x${string}`,
      abi: OPEN_MARKET_V2_CONFIG.abi,
      functionName: 'makeCollectionOffer',
      args: [collection as `0x${string}`, BigInt(quantity), BigInt(duration)],
      value: offerPrice,
    });
  };
}

export function useAcceptOpenMarketCollectionOffer() {
  const { writeContract } = useWriteContract();
  
  return async (collection: string, tokenId: bigint, offerId: bigint) => {
    return writeContract({
      address: OPEN_MARKET_V2_CONFIG.address as `0x${string}`,
      abi: OPEN_MARKET_V2_CONFIG.abi,
      functionName: 'acceptCollectionOffer',
      args: [collection as `0x${string}`, tokenId, offerId],
    });
  };
}

export function useCancelOpenMarketCollectionOffer() {
  const { writeContract } = useWriteContract();
  
  return async (offerId: bigint) => {
    return writeContract({
      address: OPEN_MARKET_V2_CONFIG.address as `0x${string}`,
      abi: OPEN_MARKET_V2_CONFIG.abi,
      functionName: 'cancelCollectionOffer',
      args: [offerId],
    });
  };
}
```

### 3. Update Event Listener to Query Both V1 and V2

**File: `src/hooks/useMarketplaceEventListener.ts`**

Add parallel queries for Open Market V1 and V2:

```typescript
import { 
  OPEN_MARKET_V1_CONFIG, 
  OPEN_MARKET_V2_CONFIG,
  OPEN_MARKET_V1_ADDRESS,
  OPEN_MARKET_V2_ADDRESS,
} from '@/config/contracts';

// Inside useMarketplaceEventListener hook, update Open Market section:

// Query both V1 and V2 Open Market contracts
const [omV1ListedLogs, omV1BoughtLogs, omV2ListedLogs, omV2BoughtLogs] = await Promise.all([
  // V1 Listed
  publicClient.getLogs({
    address: OPEN_MARKET_V1_ADDRESS as `0x${string}`,
    event: parseAbiItem('event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 amount, uint256 expiresAt)'),
    fromBlock,
    toBlock,
  }),
  // V1 Bought
  publicClient.getLogs({
    address: OPEN_MARKET_V1_ADDRESS as `0x${string}`,
    event: parseAbiItem('event Bought(address indexed buyer, address indexed seller, address indexed token, uint256 tokenId, address payToken, uint256 totalPrice, uint256 quantity)'),
    fromBlock,
    toBlock,
  }),
  // V2 Listed
  publicClient.getLogs({
    address: OPEN_MARKET_V2_ADDRESS as `0x${string}`,
    event: parseAbiItem('event Listed(address indexed seller, address indexed token, uint256 indexed tokenId, address payToken, uint256 pricePerUnit, uint256 amount, uint256 expiresAt)'),
    fromBlock,
    toBlock,
  }),
  // V2 Bought
  publicClient.getLogs({
    address: OPEN_MARKET_V2_ADDRESS as `0x${string}`,
    event: parseAbiItem('event Bought(address indexed buyer, address indexed seller, address indexed token, uint256 tokenId, address payToken, uint256 totalPrice, uint256 quantity)'),
    fromBlock,
    toBlock,
  }),
]);

// Combine and process with version detection
const allListedLogs = [...omV1ListedLogs, ...omV2ListedLogs];
const allBoughtLogs = [...omV1BoughtLogs, ...omV2BoughtLogs];

// Process Listed events
for (const log of allListedLogs) {
  const isV1Event = log.address.toLowerCase() === OPEN_MARKET_V1_ADDRESS.toLowerCase();
  const marketplaceContract = isV1Event ? OPEN_MARKET_V1_ADDRESS : OPEN_MARKET_V2_ADDRESS;
  
  const { seller, token, tokenId, pricePerUnit, expiresAt } = log.args;
  
  await supabase
    .from('external_marketplace_items')
    .upsert({
      contract_address: token.toLowerCase(),
      token_id: Number(tokenId),
      seller_address: seller.toLowerCase(),
      price: Number(formatEther(pricePerUnit)),
      is_active: true,
      marketplace_name: 'openmarket',
      marketplace_contract: marketplaceContract.toLowerCase(), // ⚠️ KEY: Store version
      block_number: Number(log.blockNumber),
      updated_at: new Date().toISOString(),
    });
}

// Similar pattern for Bought events
```

### 4. Marketplace Version Detection Utility

**File: `src/lib/marketplace-utils.ts`**

```typescript
import { 
  OPEN_MARKET_V1_ADDRESS, 
  OPEN_MARKET_V2_ADDRESS,
  OPEN_MARKET_V1_CONFIG,
  OPEN_MARKET_V2_CONFIG,
} from '@/config/contracts';

export function detectOpenMarketVersion(marketplaceContract?: string): 'v1' | 'v2' | null {
  if (!marketplaceContract) return null;
  
  const normalized = marketplaceContract.toLowerCase();
  
  if (normalized === OPEN_MARKET_V1_ADDRESS.toLowerCase()) return 'v1';
  if (normalized === OPEN_MARKET_V2_ADDRESS.toLowerCase()) return 'v2';
  
  return null;
}

export function getOpenMarketConfig(version: 'v1' | 'v2') {
  return version === 'v1' ? OPEN_MARKET_V1_CONFIG : OPEN_MARKET_V2_CONFIG;
}

export function getOpenMarketAddress(version: 'v1' | 'v2') {
  return version === 'v1' ? OPEN_MARKET_V1_ADDRESS : OPEN_MARKET_V2_ADDRESS;
}

export function supportsCollectionOffers(marketplaceContract?: string): boolean {
  const version = detectOpenMarketVersion(marketplaceContract);
  return version === 'v2'; // Only V2 supports collection offers
}
```

### 5. Update UI Components

**Example: Show collection offers tab only on V2 collections**

```typescript
import { supportsCollectionOffers } from '@/lib/marketplace-utils';

function ExternalCollectionPage({ collection }: Props) {
  const { data: collectionData } = useQuery({
    queryKey: ['collection', collection],
    queryFn: async () => {
      const { data } = await supabase
        .from('external_marketplace_items')
        .select('marketplace_contract')
        .eq('contract_address', collection.toLowerCase())
        .eq('is_active', true)
        .single();
      return data;
    },
  });
  
  const showCollectionOffers = supportsCollectionOffers(collectionData?.marketplace_contract);
  
  return (
    <Tabs defaultValue="items">
      <TabsList>
        <TabsTrigger value="items">Items</TabsTrigger>
        <TabsTrigger value="activity">Activity</TabsTrigger>
        {showCollectionOffers && (
          <TabsTrigger value="offers">
            Collection Offers
            <Badge variant="secondary" className="ml-2">V2</Badge>
          </TabsTrigger>
        )}
      </TabsList>
      
      {showCollectionOffers && (
        <TabsContent value="offers">
          <OpenMarketCollectionOffersTab collection={collection} />
        </TabsContent>
      )}
    </Tabs>
  );
}
```

**Example: Buy/Sell with version detection**

```typescript
import { detectOpenMarketVersion, getOpenMarketConfig } from '@/lib/marketplace-utils';

async function buyExternalNFT(collection: string, tokenId: bigint) {
  // Detect which marketplace version the NFT is listed on
  const { data: nftData } = await supabase
    .from('external_marketplace_items')
    .select('marketplace_contract, list_id')
    .eq('contract_address', collection.toLowerCase())
    .eq('token_id', Number(tokenId))
    .eq('is_active', true)
    .single();
  
  const version = detectOpenMarketVersion(nftData?.marketplace_contract);
  const marketplaceConfig = getOpenMarketConfig(version || 'v2');
  
  // Use the correct contract
  await writeContract({
    address: marketplaceConfig.address as `0x${string}`,
    abi: marketplaceConfig.abi,
    functionName: 'buyItem',
    args: [BigInt(nftData.list_id), 1n],
    value: parseEther(nftData.price.toString()),
  });
}
```

### 6. Database Query Patterns

```typescript
// Get all V2 listings (supports collection offers)
const { data: v2Listings } = await supabase
  .from('external_marketplace_items')
  .select('*')
  .eq('marketplace_contract', OPEN_MARKET_V2_ADDRESS.toLowerCase())
  .eq('is_active', true);

// Get marketplace stats
const { data: stats } = await supabase
  .from('open_market_stats')
  .select('*')
  .single();

console.log('V1 active listings:', stats.v1_active_listings);
console.log('V2 active listings:', stats.v2_active_listings);

// Check if specific NFT supports collection offers
const { data: version } = await supabase
  .rpc('get_open_market_version', {
    p_collection_address: '0x...',
    p_token_id: 123,
  });

console.log('Marketplace version:', version); // 'v1', 'v2', or null
```

## Testing Checklist

- [ ] Compile TheOpenMarketV2 successfully
- [ ] Deploy to Gravity testnet/mainnet
- [ ] Verify contract on explorer
- [ ] Update contracts.ts with V2 address and ABI
- [ ] Apply database migration
- [ ] Test make collection offer on V2
- [ ] Test accept collection offer
- [ ] Test cancel collection offer
- [ ] Verify V1 listings still functional
- [ ] Verify event listener captures both V1 and V2
- [ ] Test buy/sell on both versions
- [ ] Check database stores correct marketplace_contract

## Common Gotchas

1. **Always check marketplace_contract column** before contract calls
2. **Collection offers only work on ERC721**, not ERC1155
3. **V1 listings won't show collection offers tab** - this is expected
4. **Event listener must query both contracts** in parallel
5. **Database migration must be applied** before deploying frontend changes
6. **ABI must include collection offer functions** for V2

## Rollback Plan

If issues arise, simply point `OPEN_MARKET_CONFIG` back to V1:
```typescript
export const OPEN_MARKET_CONFIG = OPEN_MARKET_V1_CONFIG;
```

Both contracts remain operational independently.
