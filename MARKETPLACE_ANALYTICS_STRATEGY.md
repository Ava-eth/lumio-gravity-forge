# LUMIO Marketplace Analytics Strategy
## Comprehensive Parameter & Data Flow Documentation

> **Date**: October 27, 2025  
> **Purpose**: Complete reference for implementing marketplace analytics features (floor price, total volume, trending collections, etc.)

---

## Table of Contents
1. [Data Sources Overview](#data-sources-overview)
2. [Contract Parameters](#contract-parameters)
3. [Database Schema](#database-schema)
4. [Hook Parameters & Data Flow](#hook-parameters--data-flow)
5. [Analytics Metrics Implementation](#analytics-metrics-implementation)
6. [Real-time Data Synchronization](#real-time-data-synchronization)
7. [Optimization Strategies](#optimization-strategies)

---

## 1. Data Sources Overview

### Primary Data Sources
1. **On-Chain (Smart Contracts)** - Source of truth for ownership, listings, auctions
2. **Supabase Database** - Fast queries, analytics, social features
3. **IPFS (Pinata)** - NFT metadata and images

### Data Flow Pattern
```
Blockchain Event → Hook Transaction → Database Sync → Real-time Update → UI Refresh
```

---

## 2. Contract Parameters

### A. Marketplace Contract (`0xAa5528414ce0088f401B8E6553f94c64D36522a9`)

#### Read Functions (View/Pure)
```typescript
// Listing Information
listings(address collection, uint256 tokenId) returns (
  address collection,
  uint256 tokenId,
  address seller,
  uint256 price,      // Price in wei (1e18 = 1 G)
  bool active,
  bool isPrivate,
  address allowedBuyer
)

// Auction Information
auctions(address collection, uint256 tokenId) returns (
  address collection,
  uint256 tokenId,
  address seller,
  uint256 minBid,
  uint256 highestBid,
  address highestBidder,
  uint256 endTime,    // Unix timestamp
  bool active,
  bool isPrivate,
  address allowedBidder
)

// User Pending Withdrawals
pendingWithdrawals(address user) returns (uint256) // Amount in wei
```

#### Write Functions (State-Changing)
```typescript
// List NFT for sale
listNFT(
  address collection,
  uint256 tokenId,
  uint256 price,        // Must be in wei
  bool isPrivate,
  address allowedBuyer
) payable

// Remove listing
delistNFT(address collection, uint256 tokenId)

// Purchase NFT
buyNFT(address collection, uint256 tokenId) payable
// Requires: msg.value = price + 2.5% platform fee

// Create auction
createAuction(
  address collection,
  uint256 tokenId,
  uint256 minBid,
  uint256 duration,     // Duration in seconds
  bool isPrivate,
  address allowedBidder
)

// Place bid
placeBid(address collection, uint256 tokenId) payable
// Requires: msg.value >= minBid (or > highestBid)

// End auction (after endTime)
endAuction(address collection, uint256 tokenId)

// Cancel auction (before any bids)
cancelAuction(address collection, uint256 tokenId)

// Withdraw earnings
withdrawPending()
```

#### Events Emitted
```solidity
event NFTListed(address indexed collection, uint256 indexed tokenId, address indexed seller, uint256 price)
event NFTDelisted(address indexed collection, uint256 indexed tokenId)
event NFTSold(address indexed collection, uint256 indexed tokenId, address seller, address buyer, uint256 price)
event AuctionCreated(address indexed collection, uint256 indexed tokenId, address indexed seller, uint256 minBid, uint256 endTime)
event BidPlaced(address indexed collection, uint256 indexed tokenId, address indexed bidder, uint256 amount)
event AuctionEnded(address indexed collection, uint256 indexed tokenId, address winner, uint256 finalPrice)
```

### B. NFT Collection Factory (`0x445C9Eb92Ae7451144C6d32068274fBd8d1d6bcD`)

#### Read Functions
```typescript
DEPLOYMENT_FEE() returns (uint256)  // 1500 G (1500 * 1e18 wei)
COLLECTION_FEE() returns (uint256)  // Additional collection fee
NFT_FEE() returns (uint256)         // Per-NFT minting fee
getDeployedCollections() returns (address[])  // All deployed collections
treasury() returns (address)        // Treasury address for fees
```

#### Write Functions
```typescript
createCollection(
  string name,
  string symbol,
  string baseURI,
  uint96 royaltyFee,        // Basis points (500 = 5%)
  address royaltyReceiver,
  uint256 mintPrice,        // Per-token price in wei
  uint256 maxSupply
) payable
// Requires: msg.value = DEPLOYMENT_FEE + COLLECTION_FEE
```

#### Events
```solidity
event CollectionDeployed(
  address indexed collection,
  address indexed deployer,
  string name,
  string symbol
)
```

### C. NFT Collection Contract (ERC721)

#### Read Functions
```typescript
tokenCounter() returns (uint256)        // Total minted count
maxSupply() returns (uint256)           // Max supply limit
mintPrice() returns (uint256)           // Price per mint in wei
mintEnabled() returns (bool)            // Minting active status
whitelistEnabled() returns (bool)       // Whitelist requirement
balanceOf(address owner) returns (uint256)
ownerOf(uint256 tokenId) returns (address)
tokenURI(uint256 tokenId) returns (string)  // IPFS URI
royaltyInfo(uint256 tokenId, uint256 salePrice) returns (address receiver, uint256 royaltyAmount)
```

#### Write Functions
```typescript
mint(uint256 amount) payable
// Requires: msg.value = mintPrice * amount

ownerMint(address to, uint256 amount)
// Owner-only, free minting

toggleMinting(bool enabled)
setMintPrice(uint256 newPrice)
setBaseURI(string newURI)
```

---

## 3. Database Schema

### A. `nft_metadata` Table
**Purpose**: Off-chain NFT data synced from blockchain

```sql
CREATE TABLE nft_metadata (
  id UUID PRIMARY KEY,
  collection_address TEXT NOT NULL,    -- Lowercase
  token_id INTEGER NOT NULL,
  owner_address TEXT NOT NULL,         -- Lowercase, current owner
  name TEXT,
  description TEXT,
  image_url TEXT,                      -- IPFS gateway URL
  metadata_uri TEXT,                   -- Original IPFS URI
  attributes JSONB,                    -- [{trait_type, value}]
  price NUMERIC(20,8),                 -- Current listing price in G (null if not listed)
  is_listed BOOLEAN DEFAULT false,
  is_minted BOOLEAN DEFAULT true,
  chain_id INTEGER DEFAULT 1625,
  last_synced_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  
  UNIQUE(collection_address, token_id)
);

-- Critical Indexes
CREATE INDEX idx_nft_metadata_owner ON nft_metadata(owner_address);
CREATE INDEX idx_nft_metadata_collection ON nft_metadata(collection_address);
CREATE INDEX idx_nft_metadata_listed ON nft_metadata(is_listed) WHERE is_listed = true;
CREATE INDEX idx_nft_metadata_price ON nft_metadata(price) WHERE price IS NOT NULL;
```

### B. `activities` Table
**Purpose**: Transaction history and activity feed

```sql
CREATE TABLE activities (
  id UUID PRIMARY KEY,
  activity_type TEXT NOT NULL,         -- 'mint', 'list', 'delist', 'purchase', 'sale', 'transfer', 'bid'
  collection_address TEXT,             -- Lowercase
  token_id INTEGER,
  from_address TEXT,                   -- Seller/sender (lowercase)
  to_address TEXT,                     -- Buyer/receiver (lowercase)
  buyer_address TEXT,                  -- Explicit buyer for purchases
  seller_address TEXT,                 -- Explicit seller for sales
  price NUMERIC(20,8),                 -- Transaction price in G
  currency TEXT DEFAULT 'G',
  transaction_hash TEXT,               -- Blockchain tx hash
  nft_name TEXT,
  nft_image_url TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Critical Indexes
CREATE INDEX idx_activities_type ON activities(activity_type);
CREATE INDEX idx_activities_collection ON activities(collection_address);
CREATE INDEX idx_activities_seller ON activities(seller_address);
CREATE INDEX idx_activities_buyer ON activities(buyer_address);
CREATE INDEX idx_activities_created ON activities(created_at DESC);
```

### C. `users` Table
**Purpose**: User profiles and stats

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  wallet_address TEXT UNIQUE NOT NULL,  -- Lowercase
  display_name TEXT,
  bio TEXT,
  avatar_url TEXT,
  banner_url TEXT,
  is_verified_creator BOOLEAN DEFAULT false,
  nfts_minted INTEGER DEFAULT 0,
  nfts_bought INTEGER DEFAULT 0,
  nfts_sold INTEGER DEFAULT 0,
  total_volume_bought NUMERIC(20,8) DEFAULT 0,
  total_volume_sold NUMERIC(20,8) DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### D. `live_contracts` Table
**Purpose**: Deployed collection metadata

```sql
CREATE TABLE live_contracts (
  id UUID PRIMARY KEY,
  contract_address TEXT UNIQUE NOT NULL,  -- Lowercase
  contract_name TEXT NOT NULL,
  contract_symbol TEXT,
  deployer_address TEXT NOT NULL,         -- Lowercase
  max_supply INTEGER,
  mint_price NUMERIC(20,8),
  royalty_fee INTEGER,                    -- Basis points
  total_minted INTEGER DEFAULT 0,
  is_verified BOOLEAN DEFAULT false,
  deployed_at TIMESTAMP DEFAULT NOW()
);
```

---

## 4. Hook Parameters & Data Flow

### A. `useMarketplace` Hook

#### Parameters & Outputs
```typescript
// INPUT PARAMETERS
interface ListNFTParams {
  collectionAddress: string      // Contract address
  tokenId: bigint                // Token ID
  price: bigint                  // Price in wei (parseEther('1.5') for 1.5 G)
  isPrivate: boolean = false
  allowedBuyer: string = '0x0000000000000000000000000000000000000000'
}

interface BuyNFTParams {
  collectionAddress: string
  tokenId: bigint
  price: bigint                  // Listing price in wei
}

// DATABASE SYNC AFTER TRANSACTION
// On listNFT success:
await supabase.from('nft_metadata').update({
  owner_address: MARKETPLACE_ADDRESS.toLowerCase(),  // Transfer to marketplace
  is_listed: true,
  price: Number(price) / 1e18,                       // Convert to G
  last_synced_at: new Date().toISOString()
})

// On delistNFT success:
await supabase.from('nft_metadata').update({
  owner_address: userAddress.toLowerCase(),          // Return to seller
  is_listed: false,
  price: null,
  last_synced_at: new Date().toISOString()
})

// On buyNFT success:
// 1. Update NFT ownership
await supabase.from('nft_metadata').update({
  owner_address: buyerAddress.toLowerCase(),
  is_listed: false,
  price: null
})

// 2. Update buyer stats
await supabase.from('users').update({
  nfts_bought: (current + 1)
})

// 3. Update seller stats
await supabase.from('users').update({
  nfts_sold: (current + 1)
})

// 4. Record activity
await supabase.from('activities').insert({
  activity_type: 'purchase',
  from_address: sellerAddress.toLowerCase(),
  to_address: buyerAddress.toLowerCase(),
  buyer_address: buyerAddress.toLowerCase(),
  seller_address: sellerAddress.toLowerCase(),
  collection_address: collectionAddress.toLowerCase(),
  token_id: Number(tokenId),
  price: priceInG,
  currency: 'G',
  transaction_hash: txHash,
  nft_name: metadata?.name,
  nft_image_url: metadata?.image_url
})
```

### B. `useNFTCollectionFactory` Hook

#### Parameters
```typescript
interface CreateCollectionParams {
  name: string                   // Collection name
  symbol: string                 // Token symbol (e.g., "LMNFT")
  baseURI: string                // IPFS base URI for metadata
  royaltyFee: number             // Basis points (500 = 5%, max 1000 = 10%)
  royaltyRecipient: string       // Address to receive royalties
  mintPrice: string              // Price per mint in G (e.g., "0.1")
  maxSupply: number              // Maximum NFTs in collection
}

// Fee Calculation
const DEPLOYMENT_FEE = parseEther('1500')  // 1500 G
const COLLECTION_FEE = // Read from contract
const TOTAL_FEE = DEPLOYMENT_FEE + COLLECTION_FEE

// Event Log Parsing (to get deployed address)
const decoded = decodeEventLog({
  abi: NFT_COLLECTION_FACTORY_CONFIG.abi,
  data: log.data,
  topics: log.topics
})
const deployedAddress = decoded.args?.collectionAddress
```

### C. `useActivityRecorder` Hook

#### Parameters for Each Activity Type
```typescript
// MINT
recordMint({
  nft_name: string,
  nft_image_url: string,
  collection_address: string,      // Lowercase
  token_id: number,
  transaction_hash: string
})

// LIST
recordList({
  nft_name: string,
  nft_image_url: string,
  collection_address: string,
  token_id: number,
  price: number,                   // In G (not wei)
  transaction_hash: string
})

// PURCHASE
recordPurchase({
  nft_name: string,
  nft_image_url: string,
  collection_address: string,
  token_id: number,
  price: number,
  seller_address: string,          // Lowercase
  transaction_hash: string
})

// TRANSFER
recordTransfer({
  nft_name: string,
  nft_image_url: string,
  collection_address: string,
  token_id: number,
  from_address: string,
  to_address: string,
  transaction_hash: string
})
```

### D. `useUserStats` Hook

#### Query Parameters & Calculations
```typescript
// INPUT
walletAddress: string  // User's wallet

// QUERIES
// 1. Total NFTs Owned
const { count } = await supabase
  .from('nft_metadata')
  .select('id', { count: 'exact' })
  .eq('owner_address', walletAddress.toLowerCase())

// 2. Total Volume (bought + sold)
const { data } = await supabase
  .from('activities')
  .select('price')
  .or(`seller_address.ilike.${walletAddress},buyer_address.ilike.${walletAddress}`)
const totalVolume = data.reduce((sum, act) => sum + Number(act.price), 0)

// 3. Sales Count
const { count: salesCount } = await supabase
  .from('activities')
  .select('id', { count: 'exact' })
  .eq('activity_type', 'sale')
  .ilike('seller_address', walletAddress)

// OUTPUT
interface UserStats {
  totalSales: number
  totalNFTs: number
  followers: number
  totalVolume: number  // In G
}
```

---

## 5. Analytics Metrics Implementation

### A. Floor Price Calculation

**Definition**: Lowest listed price for a collection

```typescript
// Method 1: Database Query (Fast)
const { data } = await supabase
  .from('nft_metadata')
  .select('price')
  .eq('collection_address', collectionAddress.toLowerCase())
  .eq('is_listed', true)
  .order('price', { ascending: true })
  .limit(1)
  .single()

const floorPrice = data?.price || null  // In G

// Method 2: On-Chain Verification (Slower, more accurate)
// Scan all tokenIds, check marketplace.listings(collection, tokenId)
// Filter active listings, find minimum price
```

**Update Frequency**: 
- Real-time when listing/delisting occurs
- Background sync every 5 minutes for accuracy

**Storage**:
```sql
ALTER TABLE live_contracts 
ADD COLUMN floor_price NUMERIC(20,8),
ADD COLUMN floor_price_updated_at TIMESTAMP;
```

### B. Total Volume Calculation

**Definition**: Sum of all sales for a collection

```typescript
// Query activities table
const { data } = await supabase
  .from('activities')
  .select('price')
  .eq('collection_address', collectionAddress.toLowerCase())
  .in('activity_type', ['sale', 'purchase'])

const totalVolume = data.reduce((sum, act) => sum + Number(act.price || 0), 0)

// Store in collection stats
await supabase
  .from('live_contracts')
  .update({ 
    total_volume: totalVolume,
    volume_updated_at: new Date().toISOString()
  })
  .eq('contract_address', collectionAddress.toLowerCase())
```

**Storage**:
```sql
ALTER TABLE live_contracts 
ADD COLUMN total_volume NUMERIC(20,8) DEFAULT 0,
ADD COLUMN volume_24h NUMERIC(20,8) DEFAULT 0,
ADD COLUMN volume_7d NUMERIC(20,8) DEFAULT 0,
ADD COLUMN sales_count INTEGER DEFAULT 0;
```

### C. Average Sale Price

```typescript
// Average price from completed sales
const { data } = await supabase
  .from('activities')
  .select('price')
  .eq('collection_address', collectionAddress.toLowerCase())
  .eq('activity_type', 'sale')

const avgPrice = data.length > 0 
  ? data.reduce((sum, act) => sum + Number(act.price), 0) / data.length 
  : 0
```

### D. Trending Collections

**Ranking Criteria**:
1. Volume in last 24h
2. Number of sales in last 24h
3. Unique buyers in last 24h
4. Price momentum (% change)

```typescript
// Get trending collections
const { data } = await supabase
  .from('activities')
  .select('collection_address, price')
  .eq('activity_type', 'sale')
  .gte('created_at', new Date(Date.now() - 24*60*60*1000).toISOString())

// Group by collection and aggregate
const trending = data.reduce((acc, activity) => {
  const addr = activity.collection_address
  if (!acc[addr]) {
    acc[addr] = { volume: 0, sales: 0, buyers: new Set() }
  }
  acc[addr].volume += Number(activity.price)
  acc[addr].sales += 1
  acc[addr].buyers.add(activity.buyer_address)
  return acc
}, {})

// Sort by volume descending
const sorted = Object.entries(trending)
  .sort(([,a], [,b]) => b.volume - a.volume)
  .slice(0, 10)  // Top 10
```

### E. Holders Count

```typescript
// Unique owners for a collection
const { data } = await supabase
  .from('nft_metadata')
  .select('owner_address')
  .eq('collection_address', collectionAddress.toLowerCase())

const uniqueHolders = new Set(data.map(nft => nft.owner_address)).size
```

### F. Listed Percentage

```typescript
// Percentage of NFTs listed for sale
const { data: allNFTs } = await supabase
  .from('nft_metadata')
  .select('id', { count: 'exact' })
  .eq('collection_address', collectionAddress.toLowerCase())

const { data: listedNFTs } = await supabase
  .from('nft_metadata')
  .select('id', { count: 'exact' })
  .eq('collection_address', collectionAddress.toLowerCase())
  .eq('is_listed', true)

const listedPercentage = (listedNFTs.count / allNFTs.count) * 100
```

---

## 6. Real-time Data Synchronization

### A. Database Triggers

```sql
-- Automatic activity logging on ownership change
CREATE OR REPLACE FUNCTION log_marketplace_sale()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.owner_address != NEW.owner_address AND NEW.price > 0 THEN
    INSERT INTO activities (
      activity_type, collection_address, token_id,
      from_address, to_address, price, currency,
      nft_name, nft_image_url
    ) VALUES (
      'sale', NEW.collection_address, NEW.token_id,
      OLD.owner_address, NEW.owner_address, NEW.price, 'G',
      NEW.name, NEW.image_url
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_log_marketplace_sale
AFTER UPDATE OF owner_address ON nft_metadata
FOR EACH ROW EXECUTE FUNCTION log_marketplace_sale();
```

### B. Supabase Realtime Subscriptions

```typescript
// Subscribe to marketplace changes
const channel = supabase
  .channel('marketplace-updates')
  .on(
    'postgres_changes',
    {
      event: 'UPDATE',
      schema: 'public',
      table: 'nft_metadata',
      filter: 'is_listed=eq.true'
    },
    (payload) => {
      // Refresh floor price, listings count
      refetchMarketplaceStats()
    }
  )
  .on(
    'postgres_changes',
    {
      event: 'INSERT',
      schema: 'public',
      table: 'activities',
      filter: 'activity_type=eq.sale'
    },
    (payload) => {
      // Update volume, sales count
      refetchVolumeStats()
    }
  )
  .subscribe()
```

### C. Background Sync Jobs

**Edge Function: `sync-nft-metadata`**
- Runs every 10 minutes (or on-demand)
- Scans blockchain for ownership changes
- Updates `nft_metadata` table
- Parameters:
  ```typescript
  {
    collectionAddress: string,  // Which collection to sync
    startTokenId?: number,      // Optional range start
    endTokenId?: number         // Optional range end
  }
  ```

---

## 7. Optimization Strategies

### A. Caching Strategy

```typescript
// Use React Query for client-side caching
const { data: floorPrice } = useQuery({
  queryKey: ['floor-price', collectionAddress],
  queryFn: () => fetchFloorPrice(collectionAddress),
  staleTime: 5 * 60 * 1000,  // 5 minutes
  cacheTime: 30 * 60 * 1000  // 30 minutes
})
```

### B. Database Indexes (Already Applied)

```sql
-- Critical for marketplace queries
CREATE INDEX idx_nft_metadata_owner ON nft_metadata(owner_address);
CREATE INDEX idx_nft_metadata_listed ON nft_metadata(is_listed) WHERE is_listed = true;
CREATE INDEX idx_activities_type_created ON activities(activity_type, created_at DESC);
CREATE INDEX idx_activities_collection ON activities(collection_address);
```

### C. Materialized Views for Heavy Queries

```sql
-- Pre-computed collection statistics
CREATE MATERIALIZED VIEW collection_stats AS
SELECT 
  collection_address,
  COUNT(*) as total_nfts,
  COUNT(*) FILTER (WHERE is_listed = true) as listed_count,
  MIN(price) FILTER (WHERE is_listed = true) as floor_price,
  COUNT(DISTINCT owner_address) as holders_count,
  MAX(last_synced_at) as last_updated
FROM nft_metadata
GROUP BY collection_address;

-- Refresh hourly
CREATE INDEX idx_collection_stats_address ON collection_stats(collection_address);
REFRESH MATERIALIZED VIEW CONCURRENTLY collection_stats;
```

### D. Pagination & Limits

```typescript
// Always paginate large result sets
const { data, count } = await supabase
  .from('nft_metadata')
  .select('*', { count: 'exact' })
  .eq('is_listed', true)
  .range(0, 19)  // First 20 results
  .order('price', { ascending: true })
```

---

## 8. Key Formulas & Calculations

### Platform Fees
```
Buyer Pays = Listing Price + (Listing Price * 0.025)
Seller Receives = Listing Price - Royalty Fee
Platform Fee = Listing Price * 0.025 (2.5%)
Royalty Fee = Listing Price * (royaltyBasisPoints / 10000)

Example:
- Listing: 10 G
- Royalty: 5% (500 basis points)
- Buyer pays: 10.25 G
- Royalty: 0.5 G
- Platform: 0.25 G
- Seller gets: 9.5 G
```

### Price Conversions
```typescript
// Wei to G
const priceInG = Number(priceWei) / 1e18

// G to Wei
const priceWei = parseEther(priceG.toString())

// Basis Points to Percentage
const percentage = basisPoints / 100  // 500 BP = 5%
```

---

## 9. Common Query Patterns

### Get All Active Listings with Metadata
```typescript
const { data } = await supabase
  .from('nft_metadata')
  .select('*')
  .eq('is_listed', true)
  .order('price', { ascending: true })
```

### Get User's Activity Feed
```typescript
const { data } = await supabase
  .from('activities')
  .select('*')
  .or(`from_address.ilike.${address},to_address.ilike.${address}`)
  .order('created_at', { descending: true })
  .limit(50)
```

### Get Collection Sales History
```typescript
const { data } = await supabase
  .from('activities')
  .select('*')
  .eq('collection_address', collectionAddress.toLowerCase())
  .eq('activity_type', 'sale')
  .order('created_at', { descending: true })
```

### Get Top Collectors
```typescript
const { data } = await supabase
  .from('nft_metadata')
  .select('owner_address')
  .eq('collection_address', collectionAddress.toLowerCase())

// Group and count
const collectors = data.reduce((acc, nft) => {
  acc[nft.owner_address] = (acc[nft.owner_address] || 0) + 1
  return acc
}, {})

const topCollectors = Object.entries(collectors)
  .sort(([,a], [,b]) => b - a)
  .slice(0, 10)
```

---

## 10. Implementation Checklist

### Phase 1: Core Analytics
- [ ] Floor price tracker (per collection)
- [ ] Total volume counter (all-time, 24h, 7d)
- [ ] Sales count (all-time, 24h)
- [ ] Unique holders count
- [ ] Listed percentage

### Phase 2: Advanced Analytics
- [ ] Trending collections algorithm
- [ ] Price history charts
- [ ] Volume history charts
- [ ] Average sale price
- [ ] Rarity rankings (based on attributes)

### Phase 3: User Analytics
- [ ] Portfolio value calculator
- [ ] PnL (Profit & Loss) tracking
- [ ] Activity heatmap
- [ ] Top buyers/sellers leaderboard

### Phase 4: Real-time Features
- [ ] Live sale notifications
- [ ] Price alerts
- [ ] Bid notifications
- [ ] Collection watch lists

---

## 11. API Endpoints to Create

```typescript
// Collection Analytics API
GET /api/collection/:address/stats
Response: {
  floorPrice: number,
  totalVolume: number,
  volume24h: number,
  salesCount: number,
  holdersCount: number,
  listedCount: number,
  avgPrice: number
}

// Trending Collections
GET /api/trending?period=24h&limit=10
Response: Array<{
  address: string,
  name: string,
  volume: number,
  sales: number,
  volumeChange: number,
  priceChange: number
}>

// User Portfolio
GET /api/user/:address/portfolio
Response: {
  totalValue: number,
  nftsOwned: number,
  collections: Array<{
    address: string,
    count: number,
    totalValue: number
  }>
}
```

---

## Notes
- **Always use lowercase addresses** for database queries
- **Convert wei to G** before storing prices in database
- **Sync blockchain → database** after every transaction
- **Use indexing** for frequently queried columns
- **Implement pagination** for large datasets
- **Cache expensive queries** with React Query
- **Set up real-time subscriptions** for live updates

---

**Last Updated**: October 27, 2025  
**Maintainer**: Development Team  
**Version**: 1.0.0
