# LUMIO NFT Indexer API Documentation

## Base URL
```
https://web-production-1b98e.up.railway.app/api/v1
```

## Rate Limiting
- **100 requests per minute** per IP address
- Returns `429 Too Many Requests` if exceeded

## Authentication
Currently **no authentication required** - all endpoints are public.

---

## Endpoints

### 1. Get NFTs by Wallet Address
Retrieve all NFTs owned by a specific wallet address.

**Endpoint:** `GET /nfts/wallet/{address}`

**Parameters:**
- `address` (path, required): Ethereum wallet address (case-insensitive)
- `page` (query, optional): Page number (default: 1)
- `limit` (query, optional): Items per page (default: 12, max: 100)

**Example Request:**
```bash
GET /nfts/wallet/0xb38d03ec41c4381aa8df782903901ef1146dada7?page=1&limit=12
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "nfts": [
      {
        "id": "88b86225-3534-4cfd-b521-3f46586604c8",
        "collection_address": "0x483698da733bd26a8ea23351477a1a0f642e98bc",
        "collection_name": "Galxe - Genesis of Gravity [SafePal]",
        "collection_symbol": "GOG [SafePal]",
        "contract_type": "ERC721",
        "token_id": "10",
        "owner_address": "0xb38d03ec41c4381aa8df782903901ef1146dada7",
        "name": null,
        "description": null,
        "image_url": null,
        "attributes": null,
        "token_uri": "",
        "last_transfer": {
          "block_number": "108819565",
          "timestamp": "2025-11-12T21:47:46.777Z"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 12,
      "total": 8,
      "total_pages": 1,
      "has_more": false
    }
  },
  "cached_at": "2025-11-13T09:00:15.222Z"
}
```

---

### 2. Get Single NFT Details
Retrieve details for a specific NFT by collection address and token ID.

**Endpoint:** `GET /nfts/{collectionAddress}/{tokenId}`

**Parameters:**
- `collectionAddress` (path, required): NFT collection contract address
- `tokenId` (path, required): Token ID within the collection

**Example Request:**
```bash
GET /nfts/0x483698da733bd26a8ea23351477a1a0f642e98bc/10
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "nft": {
      "id": "88b86225-3534-4cfd-b521-3f46586604c8",
      "collection_address": "0x483698da733bd26a8ea23351477a1a0f642e98bc",
      "collection_name": "Galxe - Genesis of Gravity [SafePal]",
      "collection_symbol": "GOG [SafePal]",
      "contract_type": "ERC721",
      "token_id": "10",
      "owner_address": "0xb38d03ec41c4381aa8df782903901ef1146dada7",
      "name": null,
      "description": null,
      "image_url": null,
      "attributes": null,
      "token_uri": "",
      "last_transfer": {
        "block_number": "108819565",
        "timestamp": "2025-11-12T21:47:46.777Z"
      }
    }
  }
}
```

---

### 3. Get NFTs by Collection
Retrieve all NFTs from a specific collection.

**Endpoint:** `GET /nfts/collection/{collectionAddress}`

**Parameters:**
- `collectionAddress` (path, required): NFT collection contract address
- `page` (query, optional): Page number (default: 1)
- `limit` (query, optional): Items per page (default: 12, max: 100)

**Example Request:**
```bash
GET /nfts/collection/0x483698da733bd26a8ea23351477a1a0f642e98bc?page=1&limit=20
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "nfts": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 491,
      "total_pages": 25,
      "has_more": true
    }
  }
}
```

---

### 4. Get All Collections
Retrieve list of all NFT collections with optional search and filtering.

**Endpoint:** `GET /collections`

**Parameters:**
- `page` (query, optional): Page number (default: 1)
- `limit` (query, optional): Items per page (default: 20, max: 100)
- `search` (query, optional): Search by collection name or symbol
- `contractType` (query, optional): Filter by contract type (`ERC721` or `ERC1155`)
- `sortBy` (query, optional): Sort field (default: `total_supply`)
- `sortOrder` (query, optional): Sort order (`asc` or `desc`, default: `desc`)

**Example Request:**
```bash
GET /collections?search=gravity&limit=10&contractType=ERC721
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "collections": [
      {
        "id": "a1b2c3d4-...",
        "contract_address": "0x483698da733bd26a8ea23351477a1a0f642e98bc",
        "name": "Galxe - Genesis of Gravity [SafePal]",
        "symbol": "GOG [SafePal]",
        "contract_type": "ERC721",
        "total_supply": 491,
        "is_verified": false,
        "nft_count": 491,
        "unique_holders": 423,
        "floor_price": null,
        "created_at": "2025-11-12T20:30:15.123Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "total_pages": 3,
      "has_more": true
    }
  }
}
```

---

### 5. Get Collection Details
Retrieve detailed information about a specific collection.

**Endpoint:** `GET /collections/{collectionAddress}`

**Parameters:**
- `collectionAddress` (path, required): NFT collection contract address

**Example Request:**
```bash
GET /collections/0x483698da733bd26a8ea23351477a1a0f642e98bc
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "collection": {
      "id": "a1b2c3d4-...",
      "contract_address": "0x483698da733bd26a8ea23351477a1a0f642e98bc",
      "name": "Galxe - Genesis of Gravity [SafePal]",
      "symbol": "GOG [SafePal]",
      "contract_type": "ERC721",
      "total_supply": 491,
      "owner_address": "0x...",
      "base_uri": "https://...",
      "is_verified": false,
      "first_seen_block": 108000000,
      "last_indexed_block": 108819565,
      "nft_count": 491,
      "unique_holders": 423,
      "created_at": "2025-11-12T20:30:15.123Z",
      "updated_at": "2025-11-13T09:00:00.000Z"
    }
  }
}
```

---

### 6. Get NFT Transfer History
Retrieve transfer history for a specific NFT.

**Endpoint:** `GET /nfts/{collectionAddress}/{tokenId}/history`

**Parameters:**
- `collectionAddress` (path, required): NFT collection contract address
- `tokenId` (path, required): Token ID
- `page` (query, optional): Page number (default: 1)
- `limit` (query, optional): Items per page (default: 20, max: 100)

**Example Request:**
```bash
GET /nfts/0x483698da733bd26a8ea23351477a1a0f642e98bc/10/history
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "transfers": [
      {
        "id": "...",
        "from_address": "0x0000000000000000000000000000000000000000",
        "to_address": "0xb38d03ec41c4381aa8df782903901ef1146dada7",
        "transaction_hash": "0x9b1bbf9ab3856c9a44503a7f5e751f90666da04bcb02a9a1675457966b48ced4",
        "block_number": 108819565,
        "timestamp": "2025-11-12T21:47:46.777Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "total_pages": 1,
      "has_more": false
    }
  }
}
```

---

### 7. Get Indexer Status
Get current indexer synchronization status and statistics.

**Endpoint:** `GET /status`

**Example Request:**
```bash
GET /status
```

**Example Response:**
```json
{
  "success": true,
  "data": {
    "is_syncing": true,
    "last_indexed_block": 105052800,
    "current_chain_block": 108960330,
    "blocks_behind": 3907530,
    "total_collections": 985,
    "total_nfts": 91185,
    "unique_holders": 33160,
    "last_updated": "2025-11-13T09:55:00.000Z"
  },
  "cached_at": "2025-11-13T09:55:37.949Z"
}
```

---

## Response Format

All responses follow this structure:

**Success Response:**
```json
{
  "success": true,
  "data": { ... },
  "cached_at": "2025-11-13T09:55:37.949Z"
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Error message describing what went wrong"
}
```

---

## Common HTTP Status Codes

- `200 OK` - Successful request
- `400 Bad Request` - Invalid parameters
- `404 Not Found` - Resource not found
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error

---

## Data Notes

### NFT Metadata
- `name`, `description`, `image_url`, `attributes` may be `null` if metadata hasn't been fetched yet
- Metadata worker processes these asynchronously
- `token_uri` contains the metadata URL if available

### Collection Types
- `ERC721` - Standard NFT (one owner per token)
- `ERC1155` - Multi-token standard (not fully supported yet)

### Special Collections
- Collections with name "Invalid/Spam" should be filtered out in the UI
- These are contracts that failed validation but had transfers indexed

### Addresses
- All addresses are lowercase and checksummed
- Address parameters are case-insensitive

### Pagination
- Default limit: 12-20 items depending on endpoint
- Maximum limit: 100 items per request
- Use `has_more` field to determine if more pages exist

---

## CORS
CORS is enabled for all origins. You can make requests from any domain.

---

## Performance Tips

1. **Use pagination** - Don't try to fetch all data at once
2. **Cache responses** - Data is cached on the server (see `cached_at` timestamp)
3. **Filter spam** - Exclude collections where `name === "Invalid/Spam"`
4. **Batch requests** - If you need data for multiple collections, make concurrent requests
5. **Handle nulls** - Many metadata fields may be null during initial indexing

---

## Support

For issues or questions:
- Check `/status` endpoint to verify indexer is syncing
- Current indexing coverage: Blocks 50M - 109M (growing)
- Total NFTs indexed: 90K+ (growing)

---

## Changelog

**v1.0.0** (Current)
- Initial API release
- Full ERC721 support
- Partial ERC1155 support
- Transfer history tracking
- Real-time block indexing
