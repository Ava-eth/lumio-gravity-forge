# Lumio Indexer API Enhancement Specification
## Open Marketplace Collection Integration

**Date:** November 22, 2025  
**Purpose:** Enable external NFT collections (Gravity blockchain) to display in Collection Statistics alongside Lumio Factory collections

---

## Overview

Currently, the Lumio marketplace displays only **Lumio Factory collections** (created via `NFTCollectionFactory` at `0xB1d1143d1b693b348c3b60936b27F4B24D68D131`). This enhancement will add support for **external NFT collections** listed on **TheOpenMarket** contract (`0x8Aa4264b11dDceb272DE50CE5792D3B299845184`), allowing any verified Gravity blockchain NFT collection to appear in marketplace statistics.

### Current State
- ✅ Indexer tracks all Gravity NFT collections (1,498+ collections indexed)
- ✅ **Existing API Documentation:** See `/supabase/migrations/collectiondisplayapi.md`
- ✅ API endpoints already exist:
  - `GET /collections` - List all collections
  - `GET /collections/:address` - Get collection details
  - `GET /collections/:address/nfts` - Get NFTs in a collection
  - `GET /nfts/wallet/:address` - Get NFTs owned by wallet
- ✅ User profile displays Gravity NFTs successfully

### What's Missing (This Spec)
This specification focuses **exclusively** on adding **Open Marketplace** integration to your existing API. The current API documentation mentions:

> "**Pending marketplace data:** Floor price, volume, listing prices"

This spec provides implementation details for:
- 🔴 New endpoint: `/collections/stats` (marketplace-optimized format)
- 🔴 **Open Marketplace** listing data (TheOpenMarket contract, not Main Lumio Marketplace)
- 🔴 Track **Open Marketplace** sales events for volume calculations
- 🔴 Verification status from **TheOpenMarket** contract (`verifiedCollections` mapping)

### Important Distinction

**There are TWO marketplace contracts:**

1. **Main Lumio Marketplace** (`0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473`)
   - For Lumio Factory collections only
   - Already partially tracked in your API (see `is_listed` detection)
   
2. **TheOpenMarket** (`0x8Aa4264b11dDceb272DE50CE5792D3B299845184`) ← **THIS SPEC**
   - For external/public NFT collections on Gravity blockchain
   - **Not yet integrated** - this is what we're adding

---

## Technical Requirements

### 1. New API Endpoint

**Endpoint:** `GET /api/v1/collections/stats`

**Purpose:** Provide collection statistics compatible with Lumio marketplace UI

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `type` | string | 'all' | Filter: `all`, `verified`, `external` |
| `page` | number | 1 | Page number |
| `limit` | number | 50 | Items per page (max: 100) |
| `sort_by` | string | 'total_holders' | Sort: `floor_price`, `volume_24h`, `total_holders`, `listed_count` |

**Expected Response:**

```json
{
  "success": true,
  "data": [
    {
      "collection_address": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
      "collection_name": "Important Collection",
      "collection_image": "https://cdn.galxe.com/galaxy/gravity/56d6ecf8-cbe8-4452-bec2-3cba12d8ad48.gif",
      "floor_price": 50.5,
      "total_volume": 12450.75,
      "volume_24h": 340.25,
      "volume_7d": 1890.5,
      "volume_change_24h": 15.3,
      "volume_change_7d": -8.2,
      "total_supply": 19416,
      "total_holders": 12496,
      "total_sales": 156,
      "listed_count": 23,
      "avg_price": 79.81,
      "highest_sale": 500.0,
      "is_verified": true,
      "collection_type": "external"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 50,
    "total": 1498,
    "total_pages": 30,
    "has_more": true
  },
  "cached_at": "2025-11-22T14:00:00.000Z"
}
```

**Response Field Definitions:**

| Field | Type | Source | Calculation |
|-------|------|--------|-------------|
| `collection_address` | string | Database | Existing |
| `collection_name` | string | Database | Existing |
| `collection_image` | string | Database | First NFT image (existing) |
| `floor_price` | number | Open Market Contract | MIN(listing.pricePerUnit) where active |
| `total_volume` | number | Sales Database | SUM(all sales prices) |
| `volume_24h` | number | Sales Database | SUM(sales in last 24h) |
| `volume_7d` | number | Sales Database | SUM(sales in last 7 days) |
| `volume_change_24h` | number | Calculated | ((vol_24h - vol_24h_prev) / vol_24h_prev) * 100 |
| `volume_change_7d` | number | Calculated | ((vol_7d - vol_7d_prev) / vol_7d_prev) * 100 |
| `total_supply` | number | Database | Existing (count of NFTs) |
| `total_holders` | number | Database | Existing (unique owners) |
| `total_sales` | number | Sales Database | COUNT(sales) |
| `listed_count` | number | Open Market Contract | COUNT(active listings for collection) |
| `avg_price` | number | Sales Database | AVG(sale prices) |
| `highest_sale` | number | Sales Database | MAX(sale prices) |
| `is_verified` | boolean | Open Market Contract | `verifiedCollections[address]` |
| `collection_type` | string | Constant | `"external"` (vs `"lumio_factory"`) |

---

## 2. Open Market Contract Integration

### Contract Details

**Address:** `0x8Aa4264b11dDceb272DE50CE5792D3B299845184`  
**Network:** Gravity Chain (ID: 1625)  
**RPC:** `https://rpc.gravity.xyz`

### Required Contract Calls

**IMPORTANT:** These calls are for **TheOpenMarket** (`0x8Aa4264b11dDceb272DE50CE5792D3B299845184`), NOT the Main Lumio Marketplace (`0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473`).

Your current API already detects Main Marketplace listings by checking if `owner_address === '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'`. This is **separate** from Open Marketplace.

#### A. Check Verification Status (Open Marketplace Only)

```solidity
mapping(address => bool) public verifiedCollections;
```

**Implementation:**
```typescript
// For each collection - query TheOpenMarket contract
const isVerified = await openMarketContract.read.verifiedCollections([collectionAddress]);

// This is DIFFERENT from Main Marketplace's allowedCollections
```

#### B. Fetch Active Listings (Open Marketplace)

**TheOpenMarket** uses a different listing structure than Main Marketplace:

```solidity
struct Listing {
    address seller;
    address token;          // Collection address
    uint256 tokenId;
    address payToken;
    uint256 pricePerUnit;   // Price in wei
    uint256 quantity;
    uint256 expiresAt;      // Unix timestamp
    bool verified;          // Collection verified status
    bool isPrivate;
    address allowedBuyer;
}

mapping(uint256 => Listing) public listings;
uint256 public currentListId;
```

**Key Difference from Main Marketplace:**
- Main Marketplace: Uses collection/tokenId lookup directly
- **Open Marketplace**: Uses sequential listId with expiration timestamps
- Must iterate through `listings` mapping and filter by `token` (collection address)

**Implementation Strategy:**

```typescript
// Pseudo-code for fetching listings per collection
async function getCollectionListings(collectionAddress: string) {
  const listings = [];
  const currentListId = await contract.read.currentListId();
  
  // Query listings in batches (RPC optimization)
  for (let i = 0; i < currentListId; i += 100) {
    const batchListings = await Promise.all(
      Array.from({ length: 100 }, (_, idx) => 
        contract.read.listings([BigInt(i + idx)])
      )
    );
    
    // Filter for this collection and active listings
    const activeListings = batchListings.filter(listing => 
      listing.token.toLowerCase() === collectionAddress.toLowerCase() &&
      listing.expiresAt > Date.now() / 1000 &&
      !listing.isPrivate // Only public listings
    );
    
    listings.push(...activeListings);
  }
  
  return listings;
}

// Calculate floor price
const floorPrice = Math.min(...listings.map(l => Number(formatEther(l.pricePerUnit))));

// Calculate listed count
const listedCount = listings.length;
```

**Optimization Note:** Cache listing data and refresh every 30-60 seconds to avoid expensive RPC calls.

---

## 3. Database Schema Requirements

### A. Open Market Sales Table

**Note:** You may already have a `marketplace_sales` table for Main Lumio Marketplace. This is a **separate table** for TheOpenMarket contract.

Create a new table to track sales events from TheOpenMarket contract (`0x8Aa4264b11dDceb272DE50CE5792D3B299845184`):

```sql
CREATE TABLE open_market_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Transaction Details
  transaction_hash TEXT NOT NULL UNIQUE,
  block_number BIGINT NOT NULL,
  block_timestamp TIMESTAMP NOT NULL,
  
  -- NFT Details
  collection_address TEXT NOT NULL,
  token_id TEXT NOT NULL,
  
  -- Sale Details
  list_id BIGINT NOT NULL,
  seller_address TEXT NOT NULL,
  buyer_address TEXT NOT NULL,
  price NUMERIC NOT NULL, -- In G tokens (converted from wei)
  pay_token TEXT NOT NULL, -- Payment token address
  quantity INTEGER NOT NULL DEFAULT 1,
  
  -- Metadata
  created_at TIMESTAMP DEFAULT NOW(),
  
  -- Indexes for performance
  CONSTRAINT open_market_sales_unique UNIQUE (transaction_hash, list_id)
);

-- Performance indexes
CREATE INDEX idx_open_market_sales_collection ON open_market_sales(collection_address);
CREATE INDEX idx_open_market_sales_timestamp ON open_market_sales(block_timestamp DESC);
CREATE INDEX idx_open_market_sales_seller ON open_market_sales(seller_address);
CREATE INDEX idx_open_market_sales_buyer ON open_market_sales(buyer_address);

-- Comment
COMMENT ON TABLE open_market_sales IS 'Sales events from TheOpenMarket contract (0x8Aa4264b11dDceb272DE50CE5792D3B299845184)';
```

### B. Collection Stats Cache Table (Optional but Recommended)

```sql
CREATE TABLE collection_stats_cache (
  collection_address TEXT PRIMARY KEY,
  
  -- Cached Statistics
  floor_price NUMERIC,
  listed_count INTEGER,
  total_volume NUMERIC,
  volume_24h NUMERIC,
  volume_7d NUMERIC,
  volume_change_24h NUMERIC,
  volume_change_7d NUMERIC,
  total_sales INTEGER,
  avg_price NUMERIC,
  highest_sale NUMERIC,
  is_verified BOOLEAN,
  
  -- Cache Metadata
  last_updated TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP DEFAULT NOW() + INTERVAL '5 minutes'
);

CREATE INDEX idx_collection_stats_expires ON collection_stats_cache(expires_at);

COMMENT ON TABLE collection_stats_cache IS 'Cached marketplace statistics for collections to reduce RPC calls';
```

---

## 4. Event Tracking Implementation

### Events to Monitor

**Contract:** TheOpenMarket (`0x8Aa4264b11dDceb272DE50CE5792D3B299845184`)

**Event:** `ItemSold`

```solidity
event ItemSold(
    uint256 indexed listId,
    address indexed buyer,
    uint256 quantity,
    uint256 totalPrice
);
```

**Event:** `ItemListed` (Optional - for real-time updates)

```solidity
event ItemListed(
    uint256 indexed listId,
    address indexed seller,
    address indexed token,
    uint256 tokenId,
    uint256 pricePerUnit
);
```

**Event:** `ItemCancelled` (Optional)

```solidity
event ItemCancelled(
    uint256 indexed listId,
    address indexed seller
);
```

**Event:** `CollectionVerified` (Monitor verification changes)

```solidity
event CollectionVerified(
    address indexed collection,
    bool verified
);
```

### Distinguishing Between Marketplaces

Your event listeners should track both marketplaces separately:

```typescript
// Main Lumio Marketplace events (already in your API documentation)
const mainMarketplace = '0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473';

// Open Marketplace events (this spec)
const openMarketplace = '0x8Aa4264b11dDceb272DE50CE5792D3B299845184';
```

### Event Listener Implementation

```typescript
// Pseudo-code for event tracking
import { createPublicClient, http, parseAbiItem } from 'viem';

const client = createPublicClient({
  chain: { id: 1625, rpcUrls: { default: { http: ['https://rpc.gravity.xyz'] } } },
  transport: http()
});

// Listen for ItemSold events
client.watchEvent({
  address: '0x8Aa4264b11dDceb272DE50CE5792D3B299845184',
  event: parseAbiItem('event ItemSold(uint256 indexed listId, address indexed buyer, uint256 quantity, uint256 totalPrice)'),
  onLogs: async (logs) => {
    for (const log of logs) {
      const { listId, buyer, quantity, totalPrice } = log.args;
      
      // Fetch listing details to get collection address and token ID
      const listing = await contract.read.listings([listId]);
      
      // Insert into database
      await db.query(`
        INSERT INTO open_market_sales (
          transaction_hash, block_number, block_timestamp,
          collection_address, token_id, list_id,
          seller_address, buyer_address, price, quantity
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (transaction_hash, list_id) DO NOTHING
      `, [
        log.transactionHash,
        log.blockNumber,
        new Date(log.block.timestamp * 1000),
        listing.token,
        listing.tokenId.toString(),
        listId,
        listing.seller,
        buyer,
        formatEther(totalPrice),
        quantity
      ]);
      
      // Invalidate cache for this collection
      await invalidateCollectionCache(listing.token);
    }
  }
});
```

**Historical Event Sync:**

```typescript
// One-time sync of historical sales (run on initial setup)
const historicalLogs = await client.getLogs({
  address: '0x8Aa4264b11dDceb272DE50CE5792D3B299845184',
  event: parseAbiItem('event ItemSold(uint256 indexed listId, address indexed buyer, uint256 quantity, uint256 totalPrice)'),
  fromBlock: 50000000n, // Approximate contract deployment block
  toBlock: 'latest'
});

// Process and insert all historical sales
```

---

## 5. API Implementation Logic

### Endpoint Handler Pseudo-code

```typescript
async function getCollectionStats(req, res) {
  const { type = 'all', page = 1, limit = 50, sort_by = 'total_holders' } = req.query;
  
  // 1. Fetch all collections from existing database (you already have this)
  // Reference: Your existing /collections endpoint implementation
  const collections = await db.query(`
    SELECT 
      contract_address,
      name,
      symbol,
      total_supply,
      image_url,
      first_seen_block,
      created_at
    FROM collections
    WHERE contract_type = 'ERC721'
    ORDER BY total_supply DESC
    LIMIT ${limit} OFFSET ${(page - 1) * limit}
  `);
  
  // 2. Enrich each collection with marketplace data
  const enrichedCollections = await Promise.all(
    collections.map(async (collection) => {
      const address = collection.contract_address;
      
      // Check cache first
      let stats = await getFromCache(address);
      
      if (!stats || stats.expires_at < new Date()) {
        // Fetch fresh data from contract and database
        stats = await calculateCollectionStats(address);
        await saveToCache(address, stats);
      }
      
      return {
        collection_address: address,
        collection_name: collection.name,
        collection_image: collection.image_url,
        ...stats,
        collection_type: 'external'
      };
    })
  );
  
  // 3. Filter by type if requested
  const filtered = type === 'verified' 
    ? enrichedCollections.filter(c => c.is_verified)
    : enrichedCollections;
  
  // 4. Sort by requested field
  const sorted = sortCollections(filtered, sort_by);
  
  return res.json({
    success: true,
    data: sorted,
    pagination: {
      page,
      limit,
      total: filtered.length,
      total_pages: Math.ceil(filtered.length / limit),
      has_more: page * limit < filtered.length
    },
    cached_at: new Date().toISOString()
  });
}

async function calculateCollectionStats(collectionAddress: string) {
  // IMPORTANT: Use TheOpenMarket contract, not Main Marketplace
  const openMarketContract = getContract(OPEN_MARKET_ADDRESS);
  
  // Fetch from Open Marketplace contract
  const isVerified = await openMarketContract.read.verifiedCollections([collectionAddress]);
  const listings = await getActiveOpenMarketListings(collectionAddress); // Different from Main Marketplace
  
  // Calculate listing stats from Open Marketplace
  const floorPrice = listings.length > 0 
    ? Math.min(...listings.map(l => Number(formatEther(l.pricePerUnit))))
    : 0;
  const listedCount = listings.length;
  
  // Fetch sales data from open_market_sales table (NOT marketplace_sales)
  const salesData = await db.query(`
    SELECT 
      COUNT(*) as total_sales,
      SUM(price) as total_volume,
      AVG(price) as avg_price,
      MAX(price) as highest_sale,
      SUM(CASE WHEN block_timestamp > NOW() - INTERVAL '24 hours' THEN price ELSE 0 END) as volume_24h,
      SUM(CASE WHEN block_timestamp > NOW() - INTERVAL '7 days' THEN price ELSE 0 END) as volume_7d,
      SUM(CASE WHEN block_timestamp BETWEEN NOW() - INTERVAL '48 hours' AND NOW() - INTERVAL '24 hours' THEN price ELSE 0 END) as volume_24h_prev,
      SUM(CASE WHEN block_timestamp BETWEEN NOW() - INTERVAL '14 days' AND NOW() - INTERVAL '7 days' THEN price ELSE 0 END) as volume_7d_prev
    FROM open_market_sales
    WHERE collection_address = $1
  `, [collectionAddress]);
  
  const sales = salesData.rows[0];
  
  // Calculate volume changes
  const volumeChange24h = sales.volume_24h_prev > 0
    ? ((sales.volume_24h - sales.volume_24h_prev) / sales.volume_24h_prev) * 100
    : sales.volume_24h > 0 ? 100 : 0;
    
  const volumeChange7d = sales.volume_7d_prev > 0
    ? ((sales.volume_7d - sales.volume_7d_prev) / sales.volume_7d_prev) * 100
    : sales.volume_7d > 0 ? 100 : 0;
  
  // Fetch holder count from existing database
  const holderData = await db.query(`
    SELECT COUNT(DISTINCT owner_address) as total_holders
    FROM nfts
    WHERE collection_address = $1
  `, [collectionAddress]);
  
  return {
    floor_price: floorPrice,
    total_volume: Number(sales.total_volume) || 0,
    volume_24h: Number(sales.volume_24h) || 0,
    volume_7d: Number(sales.volume_7d) || 0,
    volume_change_24h: volumeChange24h,
    volume_change_7d: volumeChange7d,
    total_sales: Number(sales.total_sales) || 0,
    listed_count: listedCount,
    avg_price: Number(sales.avg_price) || 0,
    highest_sale: Number(sales.highest_sale) || 0,
    is_verified: isVerified,
    total_holders: Number(holderData.rows[0].total_holders) || 0
  };
}
```

---

## 6. Performance Optimization

### Caching Strategy

1. **Collection Stats Cache:** 5-minute TTL
2. **Active Listings Cache:** 1-minute TTL (fast-changing data)
3. **Verification Status Cache:** 1-hour TTL (rarely changes)

### RPC Call Optimization

- Batch contract calls using `multicall` when possible
- Cache contract responses in Redis/memory
- Use WebSocket subscriptions for real-time event updates
- Implement rate limiting for RPC endpoint (100 req/min suggested)

### Database Indexing

```sql
-- Ensure these indexes exist for query performance
CREATE INDEX idx_nfts_collection_owner ON nfts(collection_address, owner_address);
CREATE INDEX idx_sales_collection_timestamp ON open_market_sales(collection_address, block_timestamp DESC);
```

---

## 7. Testing & Validation

### Test Cases

1. **Verified Collections:**
   - Fetch stats for known verified collection (e.g., `0xcdc5e510323fec7a6f2301881afd3bd523023aca`)
   - Verify `is_verified = true`
   - Check floor price matches contract listings

2. **Unverified Collections:**
   - Fetch stats for unverified collection
   - Verify `is_verified = false`
   - Ensure stats still populate (volume, holders, etc.)

3. **No Listings:**
   - Collection with no active listings
   - `floor_price = 0`, `listed_count = 0`

4. **Volume Calculations:**
   - Create test sales in different time ranges
   - Verify 24h and 7d volumes calculate correctly
   - Verify percentage changes are accurate

### Sample Test Collection

**Recommended Test Collection:**  
`0xcdc5e510323fec7a6f2301881afd3bd523023aca` (Important Collection - Galxe)
- Has 19,416 NFTs
- Has 12,496 holders
- Known to have marketplace activity
- Should be verified on Open Market

---

## 8. Contract ABI Reference

### Required ABI Functions

```json
[
  {
    "inputs": [{"name": "collection", "type": "address"}],
    "name": "verifiedCollections",
    "outputs": [{"name": "", "type": "bool"}],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{"name": "listId", "type": "uint256"}],
    "name": "listings",
    "outputs": [
      {"name": "seller", "type": "address"},
      {"name": "token", "type": "address"},
      {"name": "tokenId", "type": "uint256"},
      {"name": "payToken", "type": "address"},
      {"name": "pricePerUnit", "type": "uint256"},
      {"name": "quantity", "type": "uint256"},
      {"name": "expiresAt", "type": "uint256"},
      {"name": "verified", "type": "bool"},
      {"name": "isPrivate", "type": "bool"},
      {"name": "allowedBuyer", "type": "address"}
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "currentListId",
    "outputs": [{"name": "", "type": "uint256"}],
    "stateMutability": "view",
    "type": "function"
  }
]
```

### Required Events

```json
[
  {
    "anonymous": false,
    "inputs": [
      {"indexed": true, "name": "listId", "type": "uint256"},
      {"indexed": true, "name": "buyer", "type": "address"},
      {"indexed": false, "name": "quantity", "type": "uint256"},
      {"indexed": false, "name": "totalPrice", "type": "uint256"}
    ],
    "name": "ItemSold",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {"indexed": true, "name": "listId", "type": "uint256"},
      {"indexed": true, "name": "seller", "type": "address"},
      {"indexed": true, "name": "token", "type": "address"},
      {"indexed": false, "name": "tokenId", "type": "uint256"},
      {"indexed": false, "name": "pricePerUnit", "type": "uint256"}
    ],
    "name": "ItemListed",
    "type": "event"
  }
]
```

---

## 9. Implementation Timeline

### Phase 1: Core Endpoint (Week 1)
- [ ] Create `/collections/stats` endpoint
- [ ] Implement basic response structure
- [ ] Add contract integration for `is_verified` status
- [ ] Test with known collections

### Phase 2: Listing Integration (Week 1-2)
- [ ] Implement active listings fetching
- [ ] Calculate floor price and listed count
- [ ] Add caching layer for listings
- [ ] Optimize RPC call batching

### Phase 3: Sales Tracking (Week 2)
- [ ] Create `open_market_sales` table
- [ ] Set up event listener for `ItemSold`
- [ ] Sync historical sales events
- [ ] Implement volume calculations

### Phase 4: Optimization & Testing (Week 2-3)
- [ ] Add `collection_stats_cache` table
- [ ] Implement cache invalidation logic
- [ ] Performance testing with 1000+ collections
- [ ] API documentation update

### Phase 5: Production Deployment
- [ ] Deploy to Railway
- [ ] Monitor RPC usage and costs
- [ ] Set up alerts for cache misses
- [ ] Integration testing with Lumio frontend

---

## 10. Dependencies & Resources

### Required Libraries

```json
{
  "dependencies": {
    "viem": "^2.0.0",
    "ethers": "^6.0.0", // Alternative to viem
    "@tanstack/react-query": "^5.0.0" // Frontend
  }
}
```

### Environment Variables

```env
# Gravity Chain RPC
GRAVITY_RPC_URL=https://rpc.gravity.xyz
GRAVITY_CHAIN_ID=1625

# Marketplace Contracts (BOTH)
MAIN_MARKETPLACE_ADDRESS=0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473  # Main Lumio Marketplace
OPEN_MARKET_ADDRESS=0x8Aa4264b11dDceb272DE50CE5792D3B299845184       # TheOpenMarket (external collections)

# Database
DATABASE_URL=postgresql://...

# Redis Cache (optional but recommended)
REDIS_URL=redis://...

# Rate Limiting
RPC_MAX_REQUESTS_PER_MINUTE=100
```

---

## 11. API Response Examples

### Success Response

```json
GET /api/v1/collections/stats?type=verified&limit=2

{
  "success": true,
  "data": [
    {
      "collection_address": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
      "collection_name": "Important Collection",
      "collection_image": "https://cdn.galxe.com/galaxy/gravity/56d6ecf8-cbe8-4452-bec2-3cba12d8ad48.gif",
      "floor_price": 50.5,
      "total_volume": 12450.75,
      "volume_24h": 340.25,
      "volume_7d": 1890.5,
      "volume_change_24h": 15.3,
      "volume_change_7d": -8.2,
      "total_supply": 19416,
      "total_holders": 12496,
      "total_sales": 156,
      "listed_count": 23,
      "avg_price": 79.81,
      "highest_sale": 500.0,
      "is_verified": true,
      "collection_type": "external"
    },
    {
      "collection_address": "0x7a6d4b0fdc6613f419233fd8a2181fd56700bc3e",
      "collection_name": "Lumio Collection",
      "collection_image": "https://ipfs.io/ipfs/QmXxx...",
      "floor_price": 25.0,
      "total_volume": 8920.5,
      "volume_24h": 180.0,
      "volume_7d": 1250.0,
      "volume_change_24h": -5.2,
      "volume_change_7d": 12.7,
      "total_supply": 500,
      "total_holders": 342,
      "total_sales": 89,
      "listed_count": 12,
      "avg_price": 100.23,
      "highest_sale": 450.0,
      "is_verified": true,
      "collection_type": "external"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 2,
    "total": 156,
    "total_pages": 78,
    "has_more": true
  },
  "cached_at": "2025-11-22T14:30:00.000Z"
}
```

### Error Response

```json
{
  "success": false,
  "error": "Failed to fetch collection stats",
  "details": "RPC timeout - please try again"
}
```

---

## 12. Frontend Integration Notes

### Hook Usage (Frontend Reference)

```typescript
// Frontend hook to consume this API
import { useQuery } from '@tanstack/react-query';

const INDEXER_BASE_URL = 'https://lumio-nft-api.possibleorieke.workers.dev/v1';

export function useExternalCollectionStats() {
  return useQuery({
    queryKey: ['external-collection-stats'],
    queryFn: async () => {
      const response = await fetch(`${INDEXER_BASE_URL}/collections/stats?type=verified`);
      const result = await response.json();
      return result.data;
    },
    staleTime: 30000,
    refetchInterval: 60000,
  });
}
```

### Data Compatibility

The response structure is **100% compatible** with the existing `BlockchainCollectionStats` interface used in Lumio frontend:

```typescript
interface BlockchainCollectionStats {
  collection_address: string;
  collection_name: string;
  collection_image: string;
  floor_price: number;
  total_volume: number;
  volume_24h: number;
  volume_7d: number;
  volume_change_24h: number;
  volume_change_7d: number;
  total_supply: number;
  total_holders: number;
  total_sales: number;
  listed_count: number;
  avg_price: number;
  highest_sale: number;
  is_verified: boolean;
}
```

---

## 13. Success Metrics

### KPIs to Track

1. **API Performance:**
   - Response time < 500ms (95th percentile)
   - Cache hit rate > 80%
   - RPC call success rate > 99%

2. **Data Accuracy:**
   - Floor price matches on-chain data
   - Sales volume reconciles with blockchain events
   - Listed count matches active listings

3. **System Health:**
   - Event listener uptime > 99.5%
   - Database query performance < 100ms
   - Zero data loss from missed events

---

## 14. Relationship to Existing API Documentation

### Cross-Reference

Your existing API documentation (`/supabase/migrations/collectiondisplayapi.md`) covers:
- ✅ `/collections` - List all collections
- ✅ `/collections/:address` - Get collection details
- ✅ `/collections/:address/nfts` - Get collection NFTs
- ✅ Detection of Main Marketplace listings via owner address

**This specification adds:**
- 🆕 `/collections/stats` - Marketplace-optimized stats endpoint
- 🆕 **Open Marketplace** integration (separate from Main Marketplace)
- 🆕 Floor price, volume, and sales tracking for Open Marketplace
- 🆕 Verification status from TheOpenMarket contract

### Key Differences Summary

| Feature | Main Lumio Marketplace | TheOpenMarket (This Spec) |
|---------|----------------------|---------------------------|
| **Contract Address** | `0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473` | `0x8Aa4264b11dDceb272DE50CE5792D3B299845184` |
| **Collections Supported** | Lumio Factory only | Any external/public collection |
| **Verification** | `allowedCollections` mapping | `verifiedCollections` mapping |
| **Listing Detection** | Owner = marketplace contract | `listings[listId]` mapping with expiration |
| **Current API Support** | Partial (`is_listed` field) | None (this spec adds it) |
| **Database Table** | `marketplace_sales` (if exists) | `open_market_sales` (new) |

### Implementation Note

You can implement both marketplace integrations:

1. **Enhance existing endpoints** to include Open Marketplace data:
   - `/collections/:address` → Add `open_market_stats` object
   - `/collections/:address/nfts` → Add `open_market_price` field

2. **OR create new endpoint** (recommended for clean separation):
   - `/collections/stats` → Returns unified stats for both marketplaces
   - Clients can choose which data source to use

---

## Contact & Support

**Frontend Team:** Lumio Marketplace  
**Backend Team:** Indexer API (Railway)  
**Smart Contracts:**
- Main Marketplace: `0x15639Cf7ACbe8dc49B7B8d6595A10dfF2fd3F473`
- TheOpenMarket: `0x8Aa4264b11dDceb272DE50CE5792D3B299845184`

**Documentation:**
- Existing API: `/supabase/migrations/collectiondisplayapi.md`
- This Enhancement: `/INDEXER_API_ENHANCEMENT_SPEC.md`

For questions or clarifications, reference both documents.

---

**Document Version:** 1.1  
**Last Updated:** November 22, 2025  
**Status:** ✅ Ready for Implementation  
**Changelog:**
- v1.1: Added clarification about Main Marketplace vs Open Marketplace distinction
- v1.1: Added cross-reference to existing API documentation
