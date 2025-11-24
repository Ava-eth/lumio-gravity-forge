# API Documentation

Base URL: `https://lumio-nft-api.possibleorieke.workers.dev/v1`

## Authentication

Currently, no authentication is required. Rate limiting is applied: **100 requests per minute per IP**.

## Response Format

All responses follow this structure:

```json
{
  "success": true | false,
  "data": { ... },
  "cached_at": "2025-11-12T10:30:00Z",
  "error": "Error message" // Only present when success = false
}
```

## Endpoints

### 1. Get Wallet NFTs

Retrieve all NFTs owned by a specific wallet address.

**Endpoint:** `GET /wallet/{address}`

**Parameters:**
| Name | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `address` | string | Yes | - | Ethereum wallet address (0x...) |
| `page` | integer | No | 1 | Page number |
| `limit` | integer | No | 12 | Items per page (max: 100) |
| `collection` | string | No | - | Filter by collection address |
| `include_metadata` | boolean | No | true | Include full NFT metadata |

**Example Request:**
```bash
curl "https://lumio-nft-api.possibleorieke.workers.dev/v1/wallet/0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb?page=1&limit=12"
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "nfts": [
      {
        "id": "a1b2c3d4-...",
        "collection_address": "0xcbe29f1a6685a90f68552988898baebb59ea4374",
        "collection_name": "Galxe - OAT",
        "collection_symbol": "GOAT",
        "contract_type": "ERC721",
        "token_id": "123",
        "owner_address": "0x742d35cc6634c0532925a3b844bc9e7595f0beb",
        "name": "Galxe OAT #123",
        "description": "...",
        "image_url": "https://...",
        "attributes": [
          { "trait_type": "Type", "value": "Rare" },
          { "trait_type": "Background", "value": "Blue" }
        ],
        "last_transfer": {
          "block_number": 5000000,
          "timestamp": "2025-11-10T12:00:00Z"
        }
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

---

### 2. Get NFT Details

Get detailed information about a specific NFT.

**Endpoint:** `GET /nft/{collectionAddress}/{tokenId}`

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `collectionAddress` | string | Yes | NFT collection contract address |
| `tokenId` | string | Yes | Token ID within the collection |

**Example Request:**
```bash
curl "https://lumio-nft-api.possibleorieke.workers.dev/v1/nft/0xcbe29f1a6685a90f68552988898baebb59ea4374/123"
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "id": "a1b2c3d4-...",
    "collection_address": "0xcbe29f1a6685a90f68552988898baebb59ea4374",
    "collection_name": "Galxe - OAT",
    "collection_symbol": "GOAT",
    "contract_type": "ERC721",
    "token_id": "123",
    "owner_address": "0x742d35cc6634c0532925a3b844bc9e7595f0beb",
    "name": "Galxe OAT #123",
    "description": "Achievement token for completing...",
    "image_url": "https://ipfs.io/ipfs/Qm...",
    "token_uri": "ipfs://Qm.../123",
    "metadata_uri": "https://ipfs.io/ipfs/Qm.../123",
    "attributes": [
      { "trait_type": "Type", "value": "Rare" },
      { "trait_type": "Level", "value": 5 }
    ],
    "last_transfer": {
      "block_number": 5000000,
      "timestamp": "2025-11-10T12:00:00Z",
      "transaction_hash": "0x..."
    }
  },
  "cached_at": "2025-11-12T10:30:00Z"
}
```

**Error Response (404):**
```json
{
  "success": false,
  "error": "NFT not found"
}
```

---

### 3. Search NFTs

Search for NFTs by name across all collections.

**Endpoint:** `GET /search`

**Parameters:**
| Name | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `q` | string | Yes | - | Search query (min 2 characters) |
| `page` | integer | No | 1 | Page number |
| `limit` | integer | No | 20 | Items per page (max: 100) |
| `collection` | string | No | - | Filter by collection address |

**Example Request:**
```bash
curl "https://lumio-nft-api.possibleorieke.workers.dev/v1/search?q=galxe&page=1&limit=20"
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "nfts": [
      {
        "id": "a1b2c3d4-...",
        "collection_address": "0xcbe29f1a6685a90f68552988898baebb59ea4374",
        "collection_name": "Galxe - OAT",
        "contract_type": "ERC721",
        "token_id": "456",
        "name": "Galxe Achievement",
        "description": "...",
        "image_url": "https://...",
        "owner_address": "0x..."
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 52,
      "total_pages": 3,
      "has_more": true
    }
  },
  "cached_at": "2025-11-12T10:30:00Z"
}
```

---

### 4. Get All Collections

List all NFT collections with pagination and filters.

**Endpoint:** `GET /collections`

**Parameters:**
| Name | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `page` | integer | No | 1 | Page number |
| `limit` | integer | No | 50 | Items per page (max: 100) |
| `verified_only` | boolean | No | false | Only show verified collections |
| `sort_by` | string | No | total_supply | Sort field: `total_supply`, `name`, `created_at` |
| `search` | string | No | - | Search by name or address |

**Example Request:**
```bash
curl "https://lumio-nft-api.possibleorieke.workers.dev/v1/collections?page=1&verified_only=true&sort_by=total_supply"
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "collections": [
      {
        "contract_address": "0xcbe29f1a6685a90f68552988898baebb59ea4374",
        "name": "Galxe - OAT",
        "symbol": "GOAT",
        "contract_type": "ERC721",
        "total_supply": 3952812,
        "is_verified": true,
        "base_uri": "ipfs://...",
        "stats": {
          "nft_count": 3952812,
          "unique_holders": 513000
        },
        "first_seen_block": 1234567,
        "created_at": "2025-01-01T00:00:00Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 436,
      "total_pages": 9,
      "has_more": true
    }
  },
  "cached_at": "2025-11-12T10:30:00Z"
}
```

---

### 5. Get Collection Details

Get detailed information about a specific collection.

**Endpoint:** `GET /collection/{address}`

**Parameters:**
| Name | Type | Required | Description |
|------|------|----------|-------------|
| `address` | string | Yes | Collection contract address |

**Example Request:**
```bash
curl "https://lumio-nft-api.possibleorieke.workers.dev/v1/collection/0xcbe29f1a6685a90f68552988898baebb59ea4374"
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "contract_address": "0xcbe29f1a6685a90f68552988898baebb59ea4374",
    "name": "Galxe - OAT",
    "symbol": "GOAT",
    "contract_type": "ERC721",
    "total_supply": 3952812,
    "owner_address": "0x...",
    "base_uri": "ipfs://...",
    "is_verified": true,
    "stats": {
      "nft_count": 3952812,
      "unique_holders": 513000,
      "floor_price": null,
      "total_volume": null
    },
    "first_seen_block": 1234567,
    "last_indexed_block": 5000000,
    "created_at": "2025-01-01T00:00:00Z"
  },
  "cached_at": "2025-11-12T10:30:00Z"
}
```

---

### 6. Get Collection NFTs

Get all NFTs within a specific collection.

**Endpoint:** `GET /collection/{address}/index`

**Parameters:**
| Name | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `address` | string | Yes | - | Collection contract address |
| `page` | integer | No | 1 | Page number |
| `limit` | integer | No | 12 | Items per page (max: 100) |

**Example Request:**
```bash
curl "https://lumio-nft-api.possibleorieke.workers.dev/v1/collection/0xcbe29f1a6685a90f68552988898baebb59ea4374/index?page=1&limit=20"
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "nfts": [
      {
        "token_id": "1",
        "owner_address": "0x...",
        "name": "Galxe OAT #1",
        "image_url": "https://..."
      },
      {
        "token_id": "2",
        "owner_address": "0x...",
        "name": "Galxe OAT #2",
        "image_url": "https://..."
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 3952812,
      "total_pages": 197641,
      "has_more": true
    }
  },
  "cached_at": "2025-11-12T10:30:00Z"
}
```

---

### 7. Get Indexer Status

Get the current status of the indexer service.

**Endpoint:** `GET /stats`

**Example Request:**
```bash
curl "https://lumio-nft-api.possibleorieke.workers.dev/v1/stats"
```

**Example Response:**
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
    "unique_holders": 250000,
    "last_updated": "2025-11-12T10:30:00Z"
  },
  "cached_at": "2025-11-12T10:30:00Z"
}
```

**Status Indicators:**
- `is_syncing`: `true` if actively syncing blocks
- `blocks_behind`: How many blocks behind the chain (< 10 = synced)

---

### 8. Health Check

Simple health check endpoint for monitoring.

**Endpoint:** `GET /health`

**Example Request:**
```bash
curl "https://lumio-nft-api.possibleorieke.workers.dev/health"
```

**Example Response (Healthy):**
```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2025-11-12T10:30:00Z"
}
```

**Example Response (Unhealthy - 503):**
```json
{
  "success": false,
  "error": "Database unhealthy"
}
```

---

### 9. Detailed Statistics

Get comprehensive indexer statistics.

**Endpoint:** `GET /status/stats`

**Example Request:**
```bash
curl "https://api.yourdomain.com/api/v1/status/stats"
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "indexer": {
      "last_indexed_block": 5234567,
      "is_syncing": true
    },
    "collections": {
      "total": 436,
      "verified": 18
    },
    "nfts": {
      "total": 8500000,
      "unique_holders": 250000
    },
    "metadata_queue": {
      "pending": 1250,
      "processing": 10,
      "completed": 8498740,
      "failed": 5
    },
    "activity": {
      "transfers_24h": 1523
    }
  },
  "cached_at": "2025-11-12T10:30:00Z"
}
```

---

## Error Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 400 | Bad Request (invalid parameters) |
| 404 | Resource not found |
| 429 | Too many requests (rate limit exceeded) |
| 500 | Internal server error |
| 503 | Service unavailable (database down) |

## Rate Limiting

- **Limit:** 100 requests per minute per IP address
- **Response Headers:**
  - `X-RateLimit-Limit`: Total requests allowed
  - `X-RateLimit-Remaining`: Requests remaining
  - `X-RateLimit-Reset`: Timestamp when limit resets

**Rate Limit Exceeded Response (429):**
```json
{
  "success": false,
  "error": "Too many requests, please try again later."
}
```

## Pagination

All paginated endpoints return:
```json
{
  "pagination": {
    "page": 1,          // Current page (1-indexed)
    "limit": 12,        // Items per page
    "total": 156,       // Total items across all pages
    "total_pages": 13,  // Total number of pages
    "has_more": true    // Whether more pages exist
  }
}
```

## CORS

The API allows requests from configured origins. Contact your administrator if you encounter CORS issues.

## Best Practices

1. **Use pagination** - Don't request all items at once
2. **Cache responses** - API responses include `cached_at` timestamp
3. **Handle errors gracefully** - Check `success` field before accessing `data`
4. **Respect rate limits** - Implement client-side throttling
5. **Use filters** - Narrow down results with query parameters

## SDK/Client Libraries

**TypeScript/JavaScript:**
See [`docs/FRONTEND_INTEGRATION.md`](./FRONTEND_INTEGRATION.md) for a complete React integration guide.

**Example:**
```typescript
import { NFTIndexerAPI } from './services/nft-indexer-api';

const data = await NFTIndexerAPI.getWalletNFTs(address, 1, 12);
```

## Support

- **API Issues**: Check `/status/health` endpoint first
- **Documentation**: See `/docs` folder
- **GitHub**: [Repository URL]

---

**Version:** 1.0.0  
**Last Updated:** November 2025
