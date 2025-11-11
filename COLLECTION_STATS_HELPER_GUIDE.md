# Collection Stats Helper - Integration Guide

## Overview
The `CollectionStatsHelper` contract provides a unified interface to query comprehensive statistics for NFT collections across both the NFT Factory and Open Marketplace.

## Contract Features

### Data Aggregation
- ✅ Total supply & max supply
- ✅ Mint price
- ✅ Unique holders count
- ✅ Floor price (from Open Marketplace listings)
- ✅ Active listings count
- ✅ Active auctions count
- ✅ Collection metadata (name, symbol, baseURI)

### Key Functions

#### 1. `getAllCollectionStats()`
Returns statistics for all collections deployed via the factory.

**Returns:** `CollectionStats[]`
```solidity
struct CollectionStats {
    address collectionAddress;
    string name;
    string symbol;
    uint256 totalSupply;
    uint256 maxSupply;
    uint256 mintPrice;
    address owner;
    string baseURI;
    uint256 totalHolders;
    uint256 floorPrice;
    uint256 listedCount;
    uint256 auctionCount;
}
```

#### 2. `getCollectionStats(address collection)`
Get stats for a single collection.

#### 3. `getBatchCollectionStats(address[] collections)`
Get stats for multiple specific collections in one call.

#### 4. `getCollectionListings(address collection)`
Get all active listings for a collection from Open Marketplace.

**Returns:** `ListingData[]`
```solidity
struct ListingData {
    uint256 listId;
    address token;
    uint256 tokenId;
    address seller;
    uint256 price;
}
```

#### 5. `getCollectionAuctions(address collection)`
Get all active auctions for a collection.

**Returns:** `AuctionData[]`

#### 6. `getAllHolders(address collection, uint256 totalSupply)`
Get array of unique holder addresses for a collection.

## Deployment

### Prerequisites
- NFT Factory contract address
- Open Marketplace contract address

### Deployment Script

```typescript
// scripts/deploy-stats-helper.ts
import { ethers } from "hardhat";

async function main() {
  const NFT_FACTORY = "0xB1d1143d1b693b348c3b60936b27F4B24D68D131";
  const OPEN_MARKETPLACE = "0x8Aa4264b11dDceb272DE50CE5792D3B299845184";

  const CollectionStatsHelper = await ethers.getContractFactory("CollectionStatsHelper");
  const helper = await CollectionStatsHelper.deploy(NFT_FACTORY, OPEN_MARKETPLACE);
  await helper.waitForDeployment();

  const address = await helper.getAddress();
  console.log("CollectionStatsHelper deployed to:", address);

  // Verify on block explorer
  console.log("Waiting for block confirmations...");
  await helper.deploymentTransaction()?.wait(5);

  console.log("Verifying contract...");
  await run("verify:verify", {
    address: address,
    constructorArguments: [NFT_FACTORY, OPEN_MARKETPLACE],
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

### Deployment Commands

```bash
# Compile
npx hardhat compile

# Deploy to Gravity Chain
npx hardhat run scripts/deploy-stats-helper.ts --network gravity

# Verify (if not done automatically)
npx hardhat verify --network gravity DEPLOYED_ADDRESS "0xB1d1143d1b693b348c3b60936b27F4B24D68D131" "0x8Aa4264b11dDceb272DE50CE5792D3B299845184"
```

## Frontend Integration

### 1. Add Contract Configuration

```typescript
// src/config/contracts.ts

export const COLLECTION_STATS_HELPER_ADDRESS = "0x..."; // Add deployed address

export const COLLECTION_STATS_HELPER_ABI = [
  {
    "inputs": [],
    "name": "getAllCollectionStats",
    "outputs": [{
      "components": [
        {"internalType": "address", "name": "collectionAddress", "type": "address"},
        {"internalType": "string", "name": "name", "type": "string"},
        {"internalType": "string", "name": "symbol", "type": "string"},
        {"internalType": "uint256", "name": "totalSupply", "type": "uint256"},
        {"internalType": "uint256", "name": "maxSupply", "type": "uint256"},
        {"internalType": "uint256", "name": "mintPrice", "type": "uint256"},
        {"internalType": "address", "name": "owner", "type": "address"},
        {"internalType": "string", "name": "baseURI", "type": "string"},
        {"internalType": "uint256", "name": "totalHolders", "type": "uint256"},
        {"internalType": "uint256", "name": "floorPrice", "type": "uint256"},
        {"internalType": "uint256", "name": "listedCount", "type": "uint256"},
        {"internalType": "uint256", "name": "auctionCount", "type": "uint256"}
      ],
      "internalType": "struct CollectionStatsHelper.CollectionStats[]",
      "name": "",
      "type": "tuple[]"
    }],
    "stateMutability": "view",
    "type": "function"
  },
  // ... add other functions as needed
];
```

### 2. Create React Hook

```typescript
// src/hooks/useCollectionStatsHelper.ts
import { useReadContract } from 'wagmi';
import { COLLECTION_STATS_HELPER_ADDRESS, COLLECTION_STATS_HELPER_ABI } from '@/config/contracts';

export function useCollectionStatsHelper() {
  const { data: allStats, isLoading, refetch } = useReadContract({
    address: COLLECTION_STATS_HELPER_ADDRESS as `0x${string}`,
    abi: COLLECTION_STATS_HELPER_ABI,
    functionName: 'getAllCollectionStats',
  });

  return {
    allStats,
    isLoading,
    refetch,
  };
}
```

### 3. Update Collection Stats Hook

Replace the existing `useBlockchainCollectionStats` logic to use the helper:

```typescript
// src/hooks/useBlockchainCollectionStats.ts
import { useCollectionStatsHelper } from './useCollectionStatsHelper';
import { formatEther } from 'viem';

export function useBlockchainCollectionStats() {
  const { allStats, isLoading, refetch } = useCollectionStatsHelper();

  const formattedStats = allStats?.map((stat: any) => ({
    collection_address: stat.collectionAddress,
    collection_name: stat.name,
    collection_image: stat.baseURI, // or fetch from DB
    floor_price: Number(formatEther(stat.floorPrice)),
    total_supply: Number(stat.totalSupply),
    total_holders: Number(stat.totalHolders),
    listed_count: Number(stat.listedCount),
    is_verified: true, // Check from DB
    // ... map other fields
  }));

  return {
    data: formattedStats || [],
    isLoading,
    refetch,
  };
}
```

### 4. Scheduled Updates (Backend)

Create a cron job or scheduled function to periodically fetch stats and update the database:

```typescript
// Update collection stats every 5 minutes
async function updateCollectionStats() {
  const provider = new ethers.JsonRpcProvider('https://rpc.gravity.xyz');
  const helper = new ethers.Contract(
    COLLECTION_STATS_HELPER_ADDRESS,
    COLLECTION_STATS_HELPER_ABI,
    provider
  );

  const allStats = await helper.getAllCollectionStats();

  for (const stat of allStats) {
    await supabase
      .from('collection_stats')
      .upsert({
        collection_address: stat.collectionAddress.toLowerCase(),
        floor_price: formatEther(stat.floorPrice),
        total_holders: stat.totalHolders.toString(),
        listed_count: stat.listedCount.toString(),
        auction_count: stat.auctionCount.toString(),
        total_supply: stat.totalSupply.toString(),
        updated_at: new Date().toISOString(),
      });
  }
}
```

## Gas Optimization Notes

⚠️ **Important:** Some functions like `getUniqueHoldersCount()` and `getAllHolders()` are **gas-intensive** and should only be called via:
- Static calls (view functions)
- Off-chain via ethers.js/viem
- Backend scheduled jobs

❌ **Never call these from state-changing transactions**

## Benefits

1. **Single Source of Truth**: One contract to query all collection data
2. **Reduced RPC Calls**: Batch queries instead of multiple individual calls
3. **Consistent Data**: Same calculation logic across the platform
4. **Easy Updates**: Update addresses if contracts change
5. **Gas Efficient**: View-only functions, no state changes
6. **Marketplace Integration**: Automatic floor price and listing data

## Admin Functions

Only owner can call:
- `setNFTFactory(address)` - Update factory address
- `setOpenMarketplace(address)` - Update marketplace address

## Next Steps

1. Deploy the contract to Gravity Chain
2. Add the contract address and ABI to frontend config
3. Update `useBlockchainCollectionStats` to use the helper
4. Set up backend cron job for database updates
5. Test with your existing collections
6. Monitor gas costs and optimize batch sizes if needed
