# Collection Stats Helper Guide

## Overview

The `CollectionStatsHelper` is a smart contract that aggregates comprehensive statistics from both the NFT Factory and Open Marketplace. It provides efficient batch queries for floor prices, holder counts, listing data, and more.

## Architecture

```
CollectionStatsHelper
├── Reads from NFT Factory
│   ├── Collection addresses
│   ├── Collection metadata (name, symbol, owner)
│   ├── Supply info (totalSupply, maxSupply)
│   └── Mint prices
├── Reads from Open Marketplace
│   ├── Active listings (floor prices)
│   ├── Active auctions
│   └── Trading volume
└── Calculates on-chain
    └── Unique holder counts
```

## Deployment

### 1. Deploy the Contract

```bash
npx hardhat run scripts/deploy-stats-helper.ts --network gravity
```

### 2. Update Configuration

After deployment, update the contract address in `src/config/stats-helper.ts`:

```typescript
export const STATS_HELPER_ADDRESS = '0xYourDeployedAddress' as const;
```

### 3. Verify on Block Explorer

```bash
npx hardhat verify --network gravity <STATS_HELPER_ADDRESS> "0xB1d1143d1b693b348c3b60936b27F4B24D68D131" "0x8Aa4264b11dDceb272DE50CE5792D3B299845184"
```

## Usage in React Components

### Basic Collection Stats

```typescript
import { useCollectionStats } from '@/hooks/useCollectionStatsHelper';

function CollectionCard({ collectionAddress }: { collectionAddress: string }) {
  const { data: stats, isLoading } = useCollectionStats(collectionAddress);

  if (isLoading) return <div>Loading...</div>;
  if (!stats) return <div>No data</div>;

  return (
    <div>
      <h2>{stats.name}</h2>
      <p>Total Supply: {stats.totalSupply.toString()}</p>
      <p>Floor Price: {ethers.formatEther(stats.floorPrice)} G</p>
      <p>Holders: {stats.uniqueHolders.toString()}</p>
      <p>Listed: {stats.listedCount.toString()}</p>
    </div>
  );
}
```

### All Collections Stats

```typescript
import { useAllCollectionStats } from '@/hooks/useCollectionStatsHelper';

function CollectionsPage() {
  const { data: allStats, isLoading } = useAllCollectionStats();

  if (isLoading) return <div>Loading collections...</div>;

  return (
    <div className="grid grid-cols-3 gap-4">
      {allStats?.map((stats) => (
        <div key={stats.collectionAddress}>
          <h3>{stats.name}</h3>
          <p>Floor: {ethers.formatEther(stats.floorPrice)} G</p>
          <p>Holders: {stats.uniqueHolders.toString()}</p>
        </div>
      ))}
    </div>
  );
}
```

### Floor Price Display

```typescript
import { useFloorPrice } from '@/hooks/useCollectionStatsHelper';
import { formatEther } from 'viem';

function FloorPriceDisplay({ collectionAddress }: { collectionAddress: string }) {
  const { data: floorPrice } = useFloorPrice(collectionAddress);

  return (
    <div>
      Floor Price: {floorPrice ? formatEther(floorPrice) : '—'} G
    </div>
  );
}
```

### Batch Queries for Multiple Collections

```typescript
import { useBatchFloorPrices } from '@/hooks/useCollectionStatsHelper';

function CollectionsList({ collections }: { collections: string[] }) {
  const { data: floorPrices } = useBatchFloorPrices(collections);

  return (
    <div>
      {collections.map((address, index) => (
        <div key={address}>
          {address}: {floorPrices?.[index] ? formatEther(floorPrices[index]) : '—'} G
        </div>
      ))}
    </div>
  );
}
```

## Available Hooks

### Individual Collection Queries

| Hook | Returns | Refetch Interval |
|------|---------|------------------|
| `useCollectionStats(address)` | Full stats object | 30s |
| `useFloorPrice(address)` | Floor price in wei | 15s |
| `useHoldersCount(address)` | Number of unique holders | 60s |
| `useSupplyInfo(address)` | Total & max supply | 30s |
| `useMarketplaceStats(address)` | Floor, listed, auction counts | 30s |

### Batch Queries

| Hook | Returns | Refetch Interval |
|------|---------|------------------|
| `useAllCollectionStats()` | Stats for all collections | 60s |
| `useBatchFloorPrices(addresses)` | Array of floor prices | 30s |
| `useBatchHolderCounts(addresses)` | Array of holder counts | 60s |
| `useAllCollections()` | Array of collection addresses | 120s |

## Data Structures

### CollectionStats

```typescript
interface CollectionStats {
  collectionAddress: string;     // ERC721 contract address
  name: string;                   // Collection name
  symbol: string;                 // Collection symbol
  owner: string;                  // Collection owner address
  totalSupply: bigint;            // Current token counter
  maxSupply: bigint;              // Maximum mintable tokens
  mintPrice: bigint;              // Mint price in wei
  floorPrice: bigint;             // Lowest listing price (0 if none)
  listedCount: bigint;            // Active listings count
  uniqueHolders: bigint;          // Number of unique token holders
}
```

## Performance Considerations

### Gas Efficiency

The helper contract is designed for **view-only** calls. Never use these functions in transactions as they are gas-intensive:

- ✅ **Good**: `useCollectionStats()` (off-chain read)
- ❌ **Bad**: Calling from another contract's transaction

### Holder Counting

The `getUniqueHoldersCount` function iterates through all tokens, which can be expensive for large collections:

- Collections with < 100 tokens: Fast
- Collections with 100-1000 tokens: Moderate
- Collections with > 1000 tokens: Slow (may timeout)

For large collections, consider using a backend service to cache holder counts.

### Refetch Intervals

Hooks have different refetch intervals based on data volatility:

- Floor prices: 15s (changes frequently)
- Supply/Holders: 60s (changes slowly)
- All collections: 120s (rarely changes)

Adjust these in the hook definitions if needed.

## Integration with Supabase

### Syncing Stats to Database

Create a background job to periodically sync stats:

```typescript
// Background sync service
import { supabase } from '@/integrations/supabase/client';
import { readContract } from 'viem';
import { STATS_HELPER_ADDRESS, STATS_HELPER_ABI } from '@/config/stats-helper';

async function syncCollectionStats() {
  const allStats = await readContract({
    address: STATS_HELPER_ADDRESS,
    abi: STATS_HELPER_ABI,
    functionName: 'getAllCollectionStats',
  });

  for (const stats of allStats) {
    await supabase
      .from('collection_statistics')
      .upsert({
        contract_address: stats.collectionAddress,
        floor_price: stats.floorPrice.toString(),
        total_holders: Number(stats.uniqueHolders),
        total_supply: Number(stats.totalSupply),
        listed_count: Number(stats.listedCount),
        updated_at: new Date().toISOString(),
      });
  }
}

// Run every 5 minutes
setInterval(syncCollectionStats, 5 * 60 * 1000);
```

### Using Database + Helper Together

For best performance:

1. **Database**: Fast reads for historical data, sorting, filtering
2. **Helper Contract**: Real-time data for critical displays

```typescript
function CollectionDetails({ address }: { address: string }) {
  // Get cached stats from database (fast)
  const { data: cachedStats } = useQuery(
    supabase
      .from('collection_statistics')
      .select('*')
      .eq('contract_address', address)
      .single()
  );

  // Get real-time stats from contract (accurate)
  const { data: liveStats } = useCollectionStats(address);

  // Show live data, fall back to cached
  const stats = liveStats || cachedStats;

  return <div>{/* Render stats */}</div>;
}
```

## Troubleshooting

### "Execution reverted" Errors

**Cause**: Collection doesn't implement required interfaces (name, symbol, etc.)

**Solution**: The contract uses `try/catch` blocks to handle this gracefully. Check that the collection address is valid.

### Slow Queries

**Cause**: Large collections with many tokens cause holder counting to timeout

**Solution**: 
1. Reduce refetch interval
2. Cache results in Supabase
3. Use batch queries instead of individual queries

### Incorrect Floor Prices

**Cause**: Expired listings not being filtered out

**Solution**: The contract filters by `expiresAt > block.timestamp`. Ensure marketplace listings have proper expiry times.

### No Listings Found

**Cause**: Contract iterates through all listing IDs, may miss some

**Solution**: The current implementation scans all IDs from 0 to `nextListId`. This should catch all listings.

## Contract Functions Reference

### View Functions

```solidity
// Get all collections from factory
function getAllCollections() external view returns (address[])

// Get comprehensive stats for one collection
function getCollectionStats(address collection) external view returns (CollectionStats)

// Get stats for all collections
function getAllCollectionStats() external view returns (CollectionStats[])

// Get floor price only
function getFloorPrice(address collection) external view returns (uint256)

// Get listed count only
function getListedCount(address collection) external view returns (uint256)

// Get supply info only
function getSupplyInfo(address collection) external view returns (uint256 totalSupply, uint256 maxSupply)

// Batch operations
function batchGetFloorPrices(address[] collections) external view returns (uint256[])
function batchGetHolderCounts(address[] collections) external view returns (uint256[])
function getBatchCollectionStats(address[] collections) external view returns (CollectionStats[])
```

### Admin Functions (Owner Only)

```solidity
// Update factory address
function setNFTFactory(address _nftFactory) external onlyOwner

// Update marketplace address
function setOpenMarketplace(address _openMarketplace) external onlyOwner
```

## Example: Collections Page with Stats

```typescript
import { useAllCollectionStats } from '@/hooks/useCollectionStatsHelper';
import { formatEther } from 'viem';

export default function CollectionsPage() {
  const { data: collections, isLoading, error } = useAllCollectionStats();

  if (isLoading) {
    return <div className="flex justify-center p-8">Loading collections...</div>;
  }

  if (error) {
    return <div className="text-red-500">Error loading collections</div>;
  }

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">All Collections</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {collections?.map((stats) => (
          <div key={stats.collectionAddress} className="border rounded-lg p-6">
            <h2 className="text-xl font-bold mb-2">{stats.name}</h2>
            <p className="text-sm text-gray-500 mb-4">{stats.symbol}</p>
            
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Floor Price:</span>
                <span className="font-bold">
                  {stats.floorPrice > 0n 
                    ? `${formatEther(stats.floorPrice)} G` 
                    : '—'}
                </span>
              </div>
              
              <div className="flex justify-between">
                <span>Supply:</span>
                <span>{stats.totalSupply.toString()} / {stats.maxSupply.toString()}</span>
              </div>
              
              <div className="flex justify-between">
                <span>Holders:</span>
                <span>{stats.uniqueHolders.toString()}</span>
              </div>
              
              <div className="flex justify-between">
                <span>Listed:</span>
                <span>{stats.listedCount.toString()}</span>
              </div>
              
              <div className="flex justify-between">
                <span>Mint Price:</span>
                <span>{formatEther(stats.mintPrice)} G</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

## Next Steps

1. Deploy the contract using the deployment script
2. Update the contract address in config
3. Test basic queries in your components
4. Set up Supabase sync for historical data
5. Monitor gas costs and optimize refetch intervals
6. Consider caching frequently accessed data

## Support

For issues or questions:
- Check contract events in block explorer
- Verify contract addresses are correct
- Test queries using hardhat console
- Check network connectivity to RPC
