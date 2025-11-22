# Collection & NFT API Documentation

## Overview

This API provides comprehensive collection and NFT data for the Lumio NFT Marketplace, including collection listings, statistics, and individual NFT details with marketplace integration.

**Base URL:** `https://web-production-1b98e.up.railway.app/api/v1`

---

## Endpoints

### 1. List All Collections

**GET** `/collections`

Retrieve a paginated list of all NFT collections on Lumio with marketplace statistics.

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | number | 1 | Page number for pagination |
| `limit` | number | 20 | Items per page (max: 100) |
| `search` | string | - | Search by collection name or contract address |
| `verified_only` | boolean | false | Only return verified collections |
| `sort_by` | string | 'total_supply' | Sort field: `total_supply`, `name`, `created_at` |

#### Example Request

```bash
GET /collections?page=1&limit=20&verified_only=true
```

#### Example Response

```json
{
  "success": true,
  "data": {
    "collections": [
      {
        "contract_address": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
        "name": "Important Collection",
        "symbol": "IC",
        "contract_type": "ERC721",
        "total_supply": 19416,
        "is_verified": true,
        "image_url": "https://cdn.galxe.com/galaxy/gravity/56d6ecf8-cbe8-4452-bec2-3cba12d8ad48.gif",
        "stats": {
          "nft_count": 19416,
          "unique_holders": 12496,
          "listed_count": 0
        },
        "first_seen_block": "108000000",
        "created_at": "2025-11-12T19:53:40.294Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1498,
      "total_pages": 75,
      "has_more": true
    }
  },
  "cached_at": "2025-11-22T14:00:00.000Z"
}
```

#### Response Fields

- **`image_url`**: Collection thumbnail (automatically uses the first NFT's image from the collection)
- **`stats.nft_count`**: Total number of minted NFTs
- **`stats.unique_holders`**: Number of unique wallet addresses holding NFTs from this collection
- **`stats.listed_count`**: Number of NFTs currently listed on the marketplace (owned by marketplace contract `0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473`)

---

### 2. Get Collection Details

**GET** `/collections/:address`

Retrieve detailed information about a specific collection including marketplace statistics.

#### Path Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `address` | string | Collection contract address (case-insensitive) |

#### Example Request

```bash
GET /collections/0xcdc5e510323fec7a6f2301881afd3bd523023aca
```

#### Example Response

```json
{
  "success": true,
  "data": {
    "contract_address": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
    "name": "Important Collection",
    "symbol": "IC",
    "contract_type": "ERC721",
    "total_supply": 19416,
    "owner_address": "0x...",
    "base_uri": "",
    "is_verified": true,
    "image_url": "https://cdn.galxe.com/galaxy/gravity/56d6ecf8-cbe8-4452-bec2-3cba12d8ad48.gif",
    "stats": {
      "nft_count": 19416,
      "unique_holders": 12496,
      "listed_count": 0,
      "floor_price": null,
      "volume_24h": null
    },
    "first_seen_block": "108000000",
    "last_indexed_block": "110673425",
    "created_at": "2025-11-12T19:53:40.294Z"
  }
}
```

#### Response Fields

- **`floor_price`**: Currently `null` - Ready for marketplace integration (see below)
- **`volume_24h`**: Currently `null` - Ready for marketplace integration (see below)

---

### 3. Get Collection NFTs

**GET** `/collections/:address/nfts`

Retrieve all NFTs in a specific collection with filtering and pagination.

#### Path Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `address` | string | Collection contract address (case-insensitive) |

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | number | 1 | Page number for pagination |
| `limit` | number | 12 | Items per page (max: 100) |
| `filter` | string | 'all' | Filter NFTs: `all`, `listed`, `unlisted` |
| `sort` | string | 'token_id' | Sort by: `token_id`, `price` |

#### Example Requests

```bash
# Get all NFTs in collection
GET /collections/0xcdc5e510323fec7a6f2301881afd3bd523023aca/nfts?limit=20

# Get only listed NFTs
GET /collections/0xcdc5e510323fec7a6f2301881afd3bd523023aca/nfts?filter=listed

# Get only unlisted NFTs
GET /collections/0xcdc5e510323fec7a6f2301881afd3bd523023aca/nfts?filter=unlisted&page=2
```

#### Example Response

```json
{
  "success": true,
  "data": {
    "nfts": [
      {
        "token_id": "271",
        "owner_address": "0x742d35cc6634c0532925a3b844bc9e7595f0beb",
        "name": "Gravity Ultra Rare Fragment",
        "description": "Minted by Galxe Campaign: Genesis of Gravity Mystery Box",
        "image_url": "https://dashboard.mypinata.cloud/ipfs/QmT8fBvGNj9wmgwKyVayrdmGTrDqbFCpWPCuySTiWhrc3D",
        "attributes": [
          {
            "trait_type": "Rarity",
            "value": "Ultra Rare"
          },
          {
            "trait_type": "birthday",
            "value": 1733288794,
            "display_type": "date"
          }
        ],
        "is_listed": false,
        "price": null
      },
      {
        "token_id": "10510",
        "owner_address": "0x742d35cc6634c0532925a3b844bc9e7595f0beb",
        "name": "Gravity Ultra Rare Fragment",
        "description": "Minted by Galxe Campaign: Genesis of Gravity Mystery Box",
        "image_url": "https://dashboard.mypinata.cloud/ipfs/QmT8fBvGNj9wmgwKyVayrdmGTrDqbFCpWPCuySTiWhrc3D",
        "attributes": [...],
        "is_listed": false,
        "price": null
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 19416,
      "total_pages": 971,
      "has_more": true
    }
  }
}
```

#### Response Fields

- **`is_listed`**: Boolean indicating if the NFT is currently listed on the marketplace (owned by marketplace contract)
- **`price`**: Currently `null` - Ready for marketplace integration (see below)
- **`attributes`**: Array of NFT traits/properties from metadata

#### Filter Behavior

- **`filter=all`** (default): Returns all NFTs in the collection
- **`filter=listed`**: Returns only NFTs owned by marketplace contract (`0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473`)
- **`filter=unlisted`**: Returns only NFTs NOT owned by marketplace contract

---

## Integration Notes

### Collection Thumbnails

Collections use the first NFT's `image_url` as the collection thumbnail. This is because:
- Most collections don't have dedicated collection-level metadata
- Using the first minted NFT's image provides a representative preview
- Fallback to `null` if no NFTs have metadata yet

### Marketplace Detection

NFTs are considered "listed" when their `owner_address` matches the marketplace escrow contract:
```
0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473
```

When an NFT is listed:
- Transfer event moves it to marketplace contract
- `is_listed` becomes `true`
- NFT appears in `filter=listed` results

---

## Missing Features - Marketplace Developer Requirements

### 🔴 Floor Price & Volume Tracking

Currently, `floor_price` and `volume_24h` return `null` because we need marketplace event tracking.

#### What We Need from Marketplace Contract:

**1. Listing Event Tracking**

We need to monitor your marketplace contract for listing events to capture prices:

```solidity
event NFTListed(
    address indexed nftContract,
    uint256 indexed tokenId,
    address indexed seller,
    uint256 price,
    uint256 timestamp
);

event NFTSold(
    address indexed nftContract,
    uint256 indexed tokenId,
    address indexed seller,
    address buyer,
    uint256 price,
    uint256 timestamp
);

event NFTDelisted(
    address indexed nftContract,
    uint256 indexed tokenId,
    address indexed seller,
    uint256 timestamp
);
```

**2. Information Required:**

Please provide:

- **Marketplace contract address** (we already have: `0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473`)
- **Contract ABI** - Specifically the events section
- **Event names** for:
  - NFT listing (with price)
  - NFT sale (with price)
  - NFT delisting
- **Price denomination**: Is price in wei, gwei, or ETH?
- **Payment token**: Native token (G) or ERC20?

**3. Database Schema Needed:**

Once we have the marketplace events, we'll create:

```sql
-- Marketplace listings table
CREATE TABLE marketplace_listings (
  id UUID PRIMARY KEY,
  collection_id UUID REFERENCES collections(id),
  nft_id UUID REFERENCES nfts(id),
  token_id TEXT,
  seller_address TEXT,
  price NUMERIC, -- Listing price
  status TEXT, -- 'active', 'sold', 'cancelled'
  listed_at TIMESTAMP,
  sold_at TIMESTAMP,
  cancelled_at TIMESTAMP,
  transaction_hash TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Marketplace sales table
CREATE TABLE marketplace_sales (
  id UUID PRIMARY KEY,
  collection_id UUID REFERENCES collections(id),
  nft_id UUID REFERENCES nfts(id),
  token_id TEXT,
  seller_address TEXT,
  buyer_address TEXT,
  price NUMERIC, -- Sale price
  sale_timestamp TIMESTAMP,
  transaction_hash TEXT,
  block_number BIGINT,
  created_at TIMESTAMP DEFAULT NOW()
);
```

**4. Implementation Plan:**

With marketplace events, we can:

✅ **Calculate Floor Price:**
```sql
SELECT MIN(price) FROM marketplace_listings 
WHERE collection_id = ? AND status = 'active'
```

✅ **Calculate 24h Volume:**
```sql
SELECT SUM(price) FROM marketplace_sales 
WHERE collection_id = ? 
AND sale_timestamp > NOW() - INTERVAL '24 hours'
```

✅ **Show Actual Listing Prices:**
```json
{
  "token_id": "271",
  "is_listed": true,
  "price": "370.00", // From marketplace_listings table
  "price_currency": "G"
}
```

---

## Error Responses

### Collection Not Found

```json
{
  "success": false,
  "error": "Collection not found"
}
```

**Status Code:** `404`

### Invalid Address Format

```json
{
  "success": false,
  "error": "Invalid address format"
}
```

**Status Code:** `400`

---

## Rate Limiting

- **100 requests per minute** per IP address
- Returns `429 Too Many Requests` if exceeded

---

## CORS

CORS is enabled for all origins. You can make requests from any domain.

---

## Next Steps

### For Frontend Developers:

✅ All endpoints are ready to use  
✅ Collection images auto-populate from first NFT  
✅ Listed/unlisted filtering works  
✅ Pagination supports large collections  

### For Marketplace Developers:

🔴 **Action Required:** Please provide the marketplace contract details listed above so we can add:
- Floor price calculation
- 24h volume tracking
- Individual NFT listing prices
- Historical sales data

Once we receive the marketplace contract ABI and event specifications, we can implement full price tracking within 1-2 days.

---

## Example Frontend Integration

### Display Collection List

```typescript
const response = await fetch('https://web-production-1b98e.up.railway.app/api/v1/collections?limit=20');
const { data } = await response.json();

data.collections.forEach(collection => {
  console.log({
    name: collection.name,
    image: collection.image_url,
    totalNFTs: collection.stats.nft_count,
    holders: collection.stats.unique_holders,
    listedCount: collection.stats.listed_count
  });
});
```

### Display Collection Profile

```typescript
const address = '0xcdc5e510323fec7a6f2301881afd3bd523023aca';
const response = await fetch(`https://web-production-1b98e.up.railway.app/api/v1/collections/${address}`);
const { data } = await response.json();

console.log({
  name: data.name,
  image: data.image_url,
  totalSupply: data.total_supply,
  holders: data.stats.unique_holders,
  listedCount: data.stats.listed_count,
  floorPrice: data.stats.floor_price, // null until marketplace integration
  volume24h: data.stats.volume_24h    // null until marketplace integration
});
```

### Display Collection NFTs with Filters

```typescript
// Show all NFTs
const allNFTs = await fetch(`/collections/${address}/nfts?filter=all&limit=20`);

// Show only listed NFTs
const listedNFTs = await fetch(`/collections/${address}/nfts?filter=listed&limit=20`);

// Show only unlisted NFTs
const unlistedNFTs = await fetch(`/collections/${address}/nfts?filter=unlisted&limit=20`);

const { data } = await listedNFTs.json();
data.nfts.forEach(nft => {
  console.log({
    tokenId: nft.token_id,
    name: nft.name,
    image: nft.image_url,
    isListed: nft.is_listed,
    price: nft.price // null until marketplace integration
  });
});
```

---

## Contact

For questions about marketplace integration or API usage, please contact the backend team.

**Ready to integrate:** Collection listings, NFT filtering, holder stats  
**Pending marketplace data:** Floor price, volume, listing prices
