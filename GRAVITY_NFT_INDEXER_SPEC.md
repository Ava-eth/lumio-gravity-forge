# Gravity NFT Indexer - API Specification

## Overview

Build a backend indexer service that continuously scans and indexes NFT data from Gravity Chain (chainId: 1625) to provide fast, efficient NFT queries for the LUMIO marketplace frontend.

## Problem Statement

Currently, the frontend:
- Hardcodes 436+ collection contract addresses in multiple files
- Scans blockchain directly for each user's NFTs (slow, RPC-intensive)
- Fetches metadata on-demand from IPFS (slow, unreliable)
- Cannot efficiently display/search across all NFTs on the chain
- Limited by RPC rate limits and timeout issues

## Solution: Backend Indexer

A persistent service that:
1. **Indexes all NFT contracts** on Gravity Chain (not just hardcoded list)
2. **Pre-fetches and caches** NFT metadata from IPFS/contract URIs
3. **Tracks ownership** via Transfer events
4. **Provides REST API** for fast queries
5. **Syncs continuously** with new blocks/events

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Gravity Chain (RPC)                       │
│              https://rpc.gravity.xyz                         │
└────────────────┬────────────────────────────────────────────┘
                 │
                 │ Events & Contract Calls
                 ↓
┌─────────────────────────────────────────────────────────────┐
│                   INDEXER SERVICE                            │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Block Scanner                                        │  │
│  │  - Scans Transfer events                             │  │
│  │  - Detects new NFT contracts (ERC721/ERC1155)        │  │
│  │  - Updates ownership records                          │  │
│  └──────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Metadata Fetcher                                     │  │
│  │  - Fetches tokenURI from contracts                   │  │
│  │  - Downloads JSON metadata from IPFS                 │  │
│  │  - Caches images and attributes                      │  │
│  └──────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  Database (PostgreSQL recommended)                    │  │
│  │  - Collections, NFTs, Owners, Metadata               │  │
│  └──────────────────────────────────────────────────────┘  │
└────────────────┬────────────────────────────────────────────┘
                 │
                 │ REST API
                 ↓
┌─────────────────────────────────────────────────────────────┐
│              LUMIO Frontend (React/TypeScript)               │
│  - useWalletNFTsPaginated → API call                        │
│  - Collections page → API call                              │
│  - Search/filter → API call                                 │
└─────────────────────────────────────────────────────────────┘
```

---

## Database Schema

### Collections Table
```sql
CREATE TABLE collections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contract_address TEXT UNIQUE NOT NULL,
    name TEXT,
    symbol TEXT,
    contract_type TEXT NOT NULL CHECK (contract_type IN ('ERC721', 'ERC1155')),
    total_supply BIGINT DEFAULT 0,
    owner_address TEXT,
    base_uri TEXT,
    first_seen_block BIGINT NOT NULL,
    last_indexed_block BIGINT NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT contract_address_lowercase CHECK (contract_address = LOWER(contract_address))
);

CREATE INDEX idx_collections_address ON collections(contract_address);
CREATE INDEX idx_collections_type ON collections(contract_type);
CREATE INDEX idx_collections_verified ON collections(is_verified);
```

### NFTs Table
```sql
CREATE TABLE nfts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_id UUID NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    token_id TEXT NOT NULL,
    owner_address TEXT NOT NULL,
    token_uri TEXT,
    metadata_uri TEXT,
    name TEXT,
    description TEXT,
    image_url TEXT,
    image_cached_url TEXT, -- CDN/local cache URL
    attributes JSONB,
    last_transfer_block BIGINT NOT NULL,
    last_transfer_timestamp TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(collection_id, token_id),
    CONSTRAINT owner_address_lowercase CHECK (owner_address = LOWER(owner_address))
);

CREATE INDEX idx_nfts_collection ON nfts(collection_id);
CREATE INDEX idx_nfts_owner ON nfts(owner_address);
CREATE INDEX idx_nfts_token_id ON nfts(collection_id, token_id);
CREATE INDEX idx_nfts_name_search ON nfts USING gin(to_tsvector('english', name));
```

### Transfer History Table (Optional - for activity tracking)
```sql
CREATE TABLE transfer_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nft_id UUID NOT NULL REFERENCES nfts(id) ON DELETE CASCADE,
    from_address TEXT NOT NULL,
    to_address TEXT NOT NULL,
    transaction_hash TEXT NOT NULL,
    block_number BIGINT NOT NULL,
    timestamp TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_transfers_nft ON transfer_history(nft_id);
CREATE INDEX idx_transfers_from ON transfer_history(from_address);
CREATE INDEX idx_transfers_to ON transfer_history(to_address);
CREATE INDEX idx_transfers_block ON transfer_history(block_number DESC);
```

### Indexer State Table
```sql
CREATE TABLE indexer_state (
    id INTEGER PRIMARY KEY DEFAULT 1,
    last_indexed_block BIGINT NOT NULL,
    last_indexed_timestamp TIMESTAMP NOT NULL,
    total_collections INTEGER DEFAULT 0,
    total_nfts BIGINT DEFAULT 0,
    is_syncing BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT NOW(),
    CONSTRAINT single_row CHECK (id = 1)
);
```

---

## REST API Endpoints

### Base URL
```
http://your-api-domain.com/api/v1
```

### 1. Get User's NFTs (Paginated)
**Replaces: `useWalletNFTsPaginated` hook**

```http
GET /nfts/wallet/{address}
```

**Query Parameters:**
- `page` (int, default: 1) - Page number
- `limit` (int, default: 12, max: 100) - Items per page
- `collection` (string, optional) - Filter by collection address
- `include_metadata` (bool, default: true) - Include full metadata

**Response:**
```json
{
  "success": true,
  "data": {
    "nfts": [
      {
        "id": "uuid",
        "collection_address": "0x...",
        "collection_name": "Galxe OAT",
        "token_id": "123",
        "name": "NFT Name",
        "description": "Description",
        "image_url": "https://cached-cdn.com/image.png",
        "owner_address": "0x...",
        "attributes": [
          { "trait_type": "Background", "value": "Blue" }
        ],
        "contract_type": "ERC721"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 12,
      "total": 156,
      "total_pages": 13,
      "has_more": true
    }
  },
  "cached_at": "2025-11-12T10:30:00Z"
}
```

### 2. Get All Collections
**Replaces: Hardcoded `KNOWN_GRAVITY_CONTRACTS` array**

```http
GET /collections
```

**Query Parameters:**
- `page` (int, default: 1)
- `limit` (int, default: 50)
- `verified_only` (bool, default: false) - Only verified collections
- `sort_by` (string, default: "total_supply") - Options: `total_supply`, `name`, `created_at`
- `search` (string, optional) - Search by name or address

**Response:**
```json
{
  "success": true,
  "data": {
    "collections": [
      {
        "contract_address": "0xcbe29f1a6685a90f68552988898baebb59ea4374",
        "name": "Galxe OAT",
        "symbol": "GOAT",
        "contract_type": "ERC721",
        "total_supply": 3952812,
        "is_verified": true,
        "base_uri": "ipfs://..."
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 436,
      "total_pages": 9
    }
  }
}
```

### 3. Get Collection Details
```http
GET /collections/{address}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "contract_address": "0x...",
    "name": "Collection Name",
    "symbol": "SYM",
    "contract_type": "ERC721",
    "total_supply": 10000,
    "owner_address": "0x...",
    "base_uri": "ipfs://...",
    "is_verified": true,
    "stats": {
      "unique_holders": 5000,
      "floor_price": null,
      "total_volume": null
    },
    "first_seen_block": 1234567,
    "created_at": "2025-01-01T00:00:00Z"
  }
}
```

### 4. Get NFT Details
```http
GET /nfts/{collection_address}/{token_id}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "collection_address": "0x...",
    "token_id": "123",
    "name": "NFT #123",
    "description": "...",
    "image_url": "https://...",
    "owner_address": "0x...",
    "token_uri": "ipfs://...",
    "attributes": [...],
    "contract_type": "ERC721",
    "last_transfer": {
      "block_number": 5000000,
      "timestamp": "2025-11-10T12:00:00Z",
      "transaction_hash": "0x..."
    }
  }
}
```

### 5. Search NFTs
```http
GET /nfts/search
```

**Query Parameters:**
- `q` (string, required) - Search query
- `page` (int, default: 1)
- `limit` (int, default: 20)
- `collection` (string, optional) - Filter by collection
- `attributes` (json, optional) - Filter by traits

**Response:**
```json
{
  "success": true,
  "data": {
    "nfts": [...],
    "pagination": {...}
  }
}
```

### 6. Get Indexer Status
```http
GET /status
```

**Response:**
```json
{
  "success": true,
  "data": {
    "is_syncing": true,
    "last_indexed_block": 5234567,
    "current_chain_block": 5234600,
    "blocks_behind": 33,
    "total_collections": 436,
    "total_nfts": 8500000,
    "last_updated": "2025-11-12T10:30:00Z"
  }
}
```

---

## Known Gravity Collections (Seed Data)

**Include these 18 high-priority collections for immediate indexing:**

```javascript
const PRIORITY_COLLECTIONS = [
  // Galxe Collections (8)
  '0xcbe29f1a6685a90f68552988898baebb59ea4374', // Galxe - OAT (3.9M NFTs, 513K holders)
  '0xf6b77432899d5c9c988c46742b2af9eb34352be3', // Galxe Web3 Score (500K NFTs)
  '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0', // Galxe - Horizons (22K NFTs)
  '0xca87f1f30fe4636b885401b301256cccf5912516', // Galxe - Stargate Finance (66K NFTs)
  '0x509badc4abe2d2e442d5c258123b55c7fc27481d', // Galxe - Jumper (6K NFTs)
  '0xfeeac5b657ad731d90d13dcd8f300607e6314433', // Galxe - Mission Web 3 (5.8K NFTs)
  '0xf61e4ccc7220073e197a4d75dd96f9c9ea23ee32', // Galxe Art Campaign (3.3K NFTs)
  '0xefd9010fc626fc47fc8f291dcda7b2f486a59d6d', // Galxe - Aspect Key (1.7K NFTs)
  
  // Other Popular Collections (10)
  '0x474e8e9f3ca66ebd6338f70482a32f212d27efba', // The HI's
  '0x7a6d4b0fdc6613f419233fd8a2181fd56700bc3e', // Lumio
  '0x0db8e3fce764f45e828ef9eb47ac76d6b456a214', // Lumio Collection
  '0x4fa716c2bf5eb2ed2464f5cde11cee9ebf77f694', // Number
  '0x529e680ed9042765d1d3b306934193b7c6e8a924', // fresh collection
  '0x74316de712d9db0eb8c2f247ff7689154def6c7b', // The Shard
  '0x46874edd92d5a33216fe2e151759ead76ff43747', // NomisScore (6.4K NFTs)
  '0xed4ee325b1bbf7d7dd3fcf13ab2a61dfdbb71050', // Payment ID by SPACE ID (3K NFTs)
  '0xafa5f9313f1f2b599173f24807a882f498be118c', // Merkly (1.9K NFTs)
  '0x00000000001594c61dd8a6804da9ab58ed2483ce', // NFTs2Me Owners (1.1K NFTs)
];
```

**Full list of 436+ collections available in:** `useWalletNFTsPaginated.ts` (KNOWN_GRAVITY_CONTRACTS array)

---

## Indexer Implementation Details

### 1. Block Scanner Service

**Responsibilities:**
- Monitor new blocks on Gravity Chain
- Listen for `Transfer(address,address,uint256)` events
- Detect new NFT contracts (check for ERC721/ERC1155 interfaces)
- Update NFT ownership in database

**Technology Stack:**
- Language: Node.js (TypeScript) or Python
- Web3 Library: ethers.js v6 or viem
- RPC: https://rpc.gravity.xyz

**Pseudocode:**
```typescript
async function scanBlocks() {
  const lastBlock = await getLastIndexedBlock();
  const currentBlock = await provider.getBlockNumber();
  
  for (let block = lastBlock + 1; block <= currentBlock; block++) {
    const logs = await provider.getLogs({
      fromBlock: block,
      toBlock: block,
      topics: [TRANSFER_EVENT_SIGNATURE]
    });
    
    for (const log of logs) {
      const { from, to, tokenId } = decodeTransferLog(log);
      const contractAddress = log.address;
      
      // Check if collection exists
      let collection = await db.getCollection(contractAddress);
      if (!collection) {
        // New collection discovered!
        collection = await indexNewCollection(contractAddress, block);
      }
      
      // Update NFT ownership
      await db.updateNFTOwner({
        collectionId: collection.id,
        tokenId: tokenId.toString(),
        newOwner: to,
        blockNumber: block
      });
      
      // Queue metadata fetch if not cached
      if (!await db.hasMetadata(collection.id, tokenId)) {
        await metadataQueue.add({ collectionId: collection.id, tokenId });
      }
    }
    
    await db.updateLastIndexedBlock(block);
  }
}
```

### 2. Metadata Fetcher Service

**Responsibilities:**
- Fetch `tokenURI` from contract
- Download JSON metadata from IPFS/HTTP
- Extract name, description, image, attributes
- Cache images on CDN (optional)
- Handle failures gracefully (retry queue)

**Queue-Based Processing:**
- Use Bull/BullMQ for job queue
- Workers fetch metadata in parallel
- Retry failed fetches with exponential backoff

**Pseudocode:**
```typescript
async function fetchMetadata(job: { collectionId, tokenId }) {
  const collection = await db.getCollection(job.collectionId);
  
  try {
    // Get tokenURI from contract
    const tokenURI = await contract.tokenURI(tokenId);
    
    // Download metadata
    const metadata = await fetchJSON(resolveIPFS(tokenURI));
    
    // Update database
    await db.updateNFTMetadata({
      collectionId: job.collectionId,
      tokenId: job.tokenId,
      name: metadata.name,
      description: metadata.description,
      imageUrl: resolveIPFS(metadata.image),
      attributes: metadata.attributes
    });
    
    // Optional: Cache image on CDN
    if (metadata.image) {
      const cachedUrl = await cdnService.cacheImage(metadata.image);
      await db.updateNFTCachedImage(job.collectionId, job.tokenId, cachedUrl);
    }
  } catch (error) {
    // Log error and retry later
    await logError(error, job);
    throw error; // Bull will retry
  }
}
```

### 3. Collection Discovery

**ERC721 Detection:**
```solidity
// Check if contract supports ERC721 interface
bytes4 constant ERC721_INTERFACE_ID = 0x80ac58cd;
bool isERC721 = contract.supportsInterface(ERC721_INTERFACE_ID);

// Try to call standard functions
string name = contract.name();
string symbol = contract.symbol();
uint256 totalSupply = contract.totalSupply(); // If available
```

**ERC1155 Detection:**
```solidity
bytes4 constant ERC1155_INTERFACE_ID = 0xd9b67a26;
bool isERC1155 = contract.supportsInterface(ERC1155_INTERFACE_ID);
```

### 4. Handling Edge Cases

**Missing Metadata:**
- Store NFT with basic info (contract + tokenId)
- Display as "NFT #123" in frontend
- Retry metadata fetch periodically

**IPFS Timeouts:**
- Use multiple IPFS gateways (ipfs.io, pinata, cloudflare)
- Implement 10-second timeout per gateway
- Fallback to next gateway on failure

**Contract Without `totalSupply()`:**
- Track supply via Transfer events (mint when `from == 0x0`)
- Increment counter in database

**Large Collections (3M+ NFTs):**
- Index ownership first (fast)
- Queue metadata fetching with lower priority
- Fetch metadata on-demand when NFT is viewed

---

## Frontend Integration Guide

### Replace `useWalletNFTsPaginated` Hook

**Current (slow):**
```typescript
// Scans 436 contracts via RPC
const { nfts, loading } = useWalletNFTsPaginated(address);
```

**New (fast):**
```typescript
// Single API call
export function useWalletNFTsFromAPI(address: string, page = 1) {
  return useQuery({
    queryKey: ['wallet-nfts', address, page],
    queryFn: async () => {
      const response = await fetch(
        `${API_URL}/nfts/wallet/${address}?page=${page}&limit=12`
      );
      if (!response.ok) throw new Error('Failed to fetch NFTs');
      return response.json();
    },
    enabled: !!address,
    staleTime: 30000, // Cache for 30s
  });
}
```

### Update Components

**Profile.tsx:**
```typescript
- const { nfts, loading } = useWalletNFTsPaginated(address);
+ const { data, isLoading } = useWalletNFTsFromAPI(address, page);
+ const nfts = data?.data?.nfts || [];
```

**Collections Page:**
```typescript
const { data } = useQuery({
  queryKey: ['collections', page],
  queryFn: async () => {
    const response = await fetch(
      `${API_URL}/collections?page=${page}&limit=50&verified_only=true`
    );
    return response.json();
  },
});
```

---

## Performance Targets

### Indexer Performance
- **Initial Sync**: Full chain scan in < 24 hours
- **Real-time Sync**: < 10 seconds behind latest block
- **Metadata Fetching**: 100+ NFTs/minute
- **Database Queries**: < 100ms response time

### API Performance
- **Get Wallet NFTs**: < 200ms (with caching)
- **Get Collections**: < 100ms (with caching)
- **Search**: < 500ms
- **Concurrent Users**: Support 1000+ simultaneous queries

### Caching Strategy
- API responses: 30-60 seconds (Redis)
- NFT metadata: Permanent (until Transfer event)
- Collection stats: 5 minutes
- Images: CDN (permanent)

---

## Deployment Architecture

### Option 1: Single Server (MVP)
```
┌──────────────────────────────────┐
│  VPS/Cloud Instance              │
│  ┌────────────────────────────┐  │
│  │  Node.js API Server        │  │
│  │  (Express/Fastify)         │  │
│  └────────────────────────────┘  │
│  ┌────────────────────────────┐  │
│  │  Block Scanner Worker      │  │
│  └────────────────────────────┘  │
│  ┌────────────────────────────┐  │
│  │  Metadata Fetcher Workers  │  │
│  │  (Bull Queue)              │  │
│  └────────────────────────────┘  │
│  ┌────────────────────────────┐  │
│  │  PostgreSQL Database       │  │
│  └────────────────────────────┘  │
│  ┌────────────────────────────┐  │
│  │  Redis (Queue + Cache)     │  │
│  └────────────────────────────┘  │
└──────────────────────────────────┘
```

### Option 2: Scalable (Production)
```
┌────────────┐     ┌────────────┐
│  API       │────▶│  Load      │
│  Servers   │     │  Balancer  │
│  (N nodes) │     └────────────┘
└────────────┘            │
                          ▼
┌──────────────────────────────────┐
│  Managed PostgreSQL (RDS/Cloud)  │
└──────────────────────────────────┘
         ▲
         │
┌────────────────────────────────┐
│  Indexer Workers (Kubernetes)  │
│  - Block Scanner               │
│  - Metadata Fetchers           │
└────────────────────────────────┘
         ▲
         │
┌────────────────────────────────┐
│  Redis Cluster (ElastiCache)   │
└────────────────────────────────┘
```

---

## Technology Recommendations

### Backend Stack
- **Language**: TypeScript (Node.js) or Python
- **Framework**: Express.js, Fastify, or Flask
- **Database**: PostgreSQL 14+ (JSONB support)
- **Queue**: Bull/BullMQ (Node.js) or Celery (Python)
- **Cache**: Redis 7+
- **Web3**: ethers.js v6, viem, or web3.py

### Infrastructure
- **Hosting**: AWS, DigitalOcean, Railway, Render
- **Database**: AWS RDS, Supabase, or self-hosted
- **CDN**: Cloudflare, AWS CloudFront (for cached images)
- **Monitoring**: Sentry, Datadog, or Prometheus

---

## Testing Strategy

### Unit Tests
- Database models (CRUD operations)
- Event decoding functions
- IPFS URL resolution
- Metadata parsing

### Integration Tests
- API endpoint responses
- Database transactions
- Queue processing

### Load Tests
- 1000+ concurrent API requests
- Bulk NFT imports
- Large collection queries

---

## Monitoring & Alerts

### Key Metrics
- **Blocks Behind**: Alert if > 100 blocks behind
- **Metadata Queue Depth**: Alert if > 10,000 pending
- **API Response Time**: Alert if p95 > 500ms
- **Error Rate**: Alert if > 1% of requests fail
- **Database Size**: Monitor disk usage

### Logging
- All API requests (with response times)
- Blockchain sync progress
- Metadata fetch failures
- Database query performance

---

## Migration Plan

### Phase 1: MVP (Week 1-2)
- ✅ Set up database schema
- ✅ Implement block scanner for 18 priority collections
- ✅ Build basic API (wallet NFTs, collections list)
- ✅ Deploy to staging environment

### Phase 2: Full Indexing (Week 3)
- ✅ Scan all 436+ known collections
- ✅ Implement metadata fetcher queue
- ✅ Add collection discovery logic
- ✅ Deploy to production

### Phase 3: Frontend Integration (Week 4)
- ✅ Replace `useWalletNFTsPaginated` with API call
- ✅ Update Collections page to use API
- ✅ Add search functionality
- ✅ Monitor performance

### Phase 4: Optimization (Ongoing)
- ✅ Add CDN for image caching
- ✅ Implement advanced search/filters
- ✅ Add analytics/stats endpoints
- ✅ Scale infrastructure as needed

---

## Security Considerations

### API Security
- **Rate Limiting**: 100 requests/minute per IP
- **CORS**: Whitelist frontend domains only
- **Input Validation**: Sanitize all address parameters
- **SQL Injection**: Use parameterized queries

### Database Security
- **Encryption at Rest**: Enable for production DB
- **Access Control**: Restrict DB access to backend only
- **Backups**: Daily automated backups with 30-day retention

### Infrastructure Security
- **Firewall**: Only expose port 443 (HTTPS)
- **SSL/TLS**: Use Let's Encrypt certificates
- **Secrets Management**: Store RPC URLs, DB passwords in env vars

---

## Cost Estimation (Monthly)

### MVP Deployment
- **VPS**: $20-50 (4GB RAM, 2 vCPU)
- **Database**: $15-30 (managed PostgreSQL)
- **Redis**: $10-15 (managed Redis)
- **CDN**: $0-10 (1TB bandwidth)
- **Total**: ~$50-100/month

### Production Scale
- **API Servers**: $100-200 (load balanced)
- **Database**: $100-200 (larger instance + backups)
- **Redis**: $50-100 (cluster)
- **CDN**: $50-100 (10TB bandwidth)
- **Monitoring**: $20-50
- **Total**: ~$300-600/month

---

## Success Criteria

### Technical Metrics
- ✅ Frontend load time < 2 seconds (vs current 10-30s)
- ✅ Support 10,000+ users without RPC rate limits
- ✅ 99.9% API uptime
- ✅ NFT metadata cached for 95%+ of NFTs

### Business Metrics
- ✅ Users can view all their NFTs instantly
- ✅ Collections page loads 10x faster
- ✅ Search works across entire Gravity ecosystem
- ✅ Reduced RPC costs by 90%

---

## API Client Example (TypeScript)

```typescript
// src/services/nft-indexer-api.ts
const API_BASE_URL = process.env.VITE_INDEXER_API_URL || 'http://localhost:3001/api/v1';

export class NFTIndexerAPI {
  static async getWalletNFTs(address: string, page = 1, limit = 12) {
    const response = await fetch(
      `${API_BASE_URL}/nfts/wallet/${address}?page=${page}&limit=${limit}`
    );
    if (!response.ok) throw new Error('Failed to fetch NFTs');
    return response.json();
  }

  static async getCollections(params: {
    page?: number;
    limit?: number;
    verified_only?: boolean;
    search?: string;
  }) {
    const query = new URLSearchParams(params as any).toString();
    const response = await fetch(`${API_BASE_URL}/collections?${query}`);
    if (!response.ok) throw new Error('Failed to fetch collections');
    return response.json();
  }

  static async getNFTDetails(collectionAddress: string, tokenId: string) {
    const response = await fetch(
      `${API_BASE_URL}/nfts/${collectionAddress}/${tokenId}`
    );
    if (!response.ok) throw new Error('Failed to fetch NFT details');
    return response.json();
  }

  static async searchNFTs(query: string, page = 1, limit = 20) {
    const response = await fetch(
      `${API_BASE_URL}/nfts/search?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`
    );
    if (!response.ok) throw new Error('Search failed');
    return response.json();
  }

  static async getIndexerStatus() {
    const response = await fetch(`${API_BASE_URL}/status`);
    if (!response.ok) throw new Error('Failed to fetch status');
    return response.json();
  }
}
```

---

## Questions to Clarify

1. **Infrastructure Preference**: AWS, DigitalOcean, Railway, or self-hosted?
2. **Budget**: What's the monthly budget for hosting?
3. **Timeline**: When do you need this deployed?
4. **Language Preference**: Node.js/TypeScript or Python?
5. **Image Caching**: Do you want to cache images on your own CDN?
6. **Historical Data**: Index from block 0 or just recent blocks?
7. **Verified Collections**: Who can verify collections? Admin only?
8. **Marketplace Integration**: Should indexer track listings from your marketplace contracts too?

---

## Contact & Next Steps

After reviewing this spec:
1. Confirm technology stack preferences
2. Set up development environment
3. Create database and initial tables
4. Build MVP block scanner
5. Deploy to staging
6. Test with frontend integration
7. Deploy to production

**Estimated Timeline**: 3-4 weeks for full production deployment
**Team Size**: 1-2 backend developers + 1 DevOps (part-time)
