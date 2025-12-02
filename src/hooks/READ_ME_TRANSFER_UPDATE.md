# Transfer Update API Documentation

**For Marketplace Team Event Listener Integration**

## Overview

This endpoint allows the marketplace's event listener to update NFT ownership data in real-time when Transfer events are detected on-chain. The indexer provides this API endpoint; the marketplace team is responsible for building the event listener and calling this endpoint.

## Endpoint

```
POST /v1/update/transfer
```

**Base URL**: `https://lumio-nft-api.possibleorieke.workers.dev`

## Authentication

All requests must include an API key in the `Authorization` header:

```
Authorization: Bearer YOUR_API_KEY
```

**API Key**: Request from indexer team (stored in Cloudflare Workers secrets)

## Request Format

### Headers
```
Content-Type: application/json
Authorization: Bearer YOUR_API_KEY
```

### Body Parameters

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `collection` | string | Yes | Contract address of the NFT collection (case-insensitive) |
| `tokenId` | string | Yes | Token ID of the NFT being transferred |
| `from` | string | No | Previous owner address (null for mints) |
| `to` | string | Yes | New owner address |
| `txHash` | string | No | Transaction hash of the transfer (for logging) |
| `blockNumber` | number | No | Block number of the transfer (for logging) |

### Example Request

```json
POST /v1/update/transfer
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json

{
  "collection": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
  "tokenId": "14604",
  "from": "0x1234567890abcdef1234567890abcdef12345678",
  "to": "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
  "txHash": "0xabc123...",
  "blockNumber": 52000000
}
```

### Mint Example (no previous owner)
```json
{
  "collection": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
  "tokenId": "14605",
  "from": null,
  "to": "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
  "txHash": "0xdef456...",
  "blockNumber": 52000001
}
```

## Response Format

### Success Response (200 OK)

```json
{
  "success": true,
  "message": "NFT ownership updated successfully",
  "data": {
    "collection": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
    "tokenId": "14604",
    "from": "0x1234567890abcdef1234567890abcdef12345678",
    "to": "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
    "txHash": "0xabc123...",
    "blockNumber": 52000000,
    "updated_at": "2025-12-02T12:34:56.789Z"
  }
}
```

### Error Responses

#### 401 Unauthorized - Missing API Key
```json
{
  "success": false,
  "error": "Missing or invalid Authorization header",
  "message": "Expected: Authorization: Bearer <API_KEY>"
}
```

#### 403 Forbidden - Invalid API Key
```json
{
  "success": false,
  "error": "Invalid API key",
  "message": "Unauthorized"
}
```

#### 400 Bad Request - Missing Required Fields
```json
{
  "success": false,
  "error": "Missing required fields",
  "message": "Required: collection, tokenId, to"
}
```

#### 404 Not Found - NFT Doesn't Exist
```json
{
  "success": false,
  "error": "NFT not found",
  "message": "No NFT found at nfts/0xcdc5e510323fec7a6f2301881afd3bd523023aca/14604.json"
}
```

#### 500 Internal Server Error
```json
{
  "success": false,
  "error": "Failed to update transfer",
  "message": "R2 write error: ..."
}
```

## What Happens on the Backend

When you call this endpoint, the indexer performs the following operations:

1. **Validates API Key** - Rejects unauthorized requests
2. **Validates Input** - Checks required fields (collection, tokenId, to)
3. **Updates NFT File** - Modifies `nfts/{collection}/{tokenId}.json`:
   - Sets `owner_address` to new owner
   - Adds `last_transfer_tx` and `last_transfer_block`
   - Updates `updated_at` timestamp
4. **Updates Previous Owner File** - If `from` is provided:
   - Removes NFT from `owners/{from}.json`
   - Decrements `total_nfts` count
5. **Updates New Owner File** - Always:
   - Adds NFT to `owners/{to}.json`
   - Increments `total_nfts` count
   - Creates owner file if first NFT
6. **Purges KV Cache** - Invalidates cache for:
   - `nft:{collection}:{tokenId}`
   - `wallet:{from}`
   - `wallet:{to}`

All file updates are written to Cloudflare R2 storage. The next API request for affected NFT/wallet will fetch fresh data.

## Integration Guide

### 1. Event Listener Setup (Your Responsibility)

Create an event listener that monitors Gravity Chain for ERC721/ERC1155 Transfer events:

```solidity
// ERC721/ERC1155 Transfer event
event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
```

**Recommended Libraries**:
- **ethers.js v6**: For event filtering and parsing
- **viem**: Modern alternative with TypeScript support

### 2. Event Listener Example (ethers.js)

```javascript
import { ethers } from 'ethers';

const provider = new ethers.JsonRpcProvider('https://rpc.gravity.xyz');
const INDEXER_API = 'https://lumio-nft-api.possibleorieke.workers.dev/v1/update/transfer';
const API_KEY = process.env.INDEXER_API_KEY;

// Watch all ERC721/ERC1155 contracts (or specific collections)
const transferFilter = {
  topics: [
    ethers.id('Transfer(address,address,uint256)'), // Topic 0: event signature
    null, // Topic 1: from (any address)
    null, // Topic 2: to (any address)
  ],
};

provider.on(transferFilter, async (log) => {
  try {
    const parsed = new ethers.Interface([
      'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
    ]).parseLog(log);

    // Call indexer API
    const response = await fetch(INDEXER_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        collection: log.address, // Contract address
        tokenId: parsed.args.tokenId.toString(),
        from: parsed.args.from === ethers.ZeroAddress ? null : parsed.args.from,
        to: parsed.args.to,
        txHash: log.transactionHash,
        blockNumber: log.blockNumber,
      }),
    });

    const result = await response.json();
    if (!result.success) {
      console.error('Indexer update failed:', result.error);
    } else {
      console.log('✅ Updated ownership:', result.data);
    }
  } catch (error) {
    console.error('Event processing error:', error);
  }
});

console.log('🔊 Listening for NFT transfers on Gravity Chain...');
```

### 3. Rate Limiting & Error Handling

**Cloudflare Workers Free Tier**:
- 100,000 requests/day
- No rate limits within free tier
- Sub-10ms response time (serverless)

**Recommended Retry Logic**:
```javascript
async function updateIndexer(transferData, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(INDEXER_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(transferData),
      });

      const result = await response.json();
      if (result.success) return result;

      // Don't retry client errors (400, 401, 403, 404)
      if (response.status >= 400 && response.status < 500) {
        throw new Error(`Client error: ${result.error}`);
      }

      // Retry server errors (500+)
      if (attempt < retries) {
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // Exponential backoff
      }
    } catch (error) {
      if (attempt === retries) throw error;
    }
  }
  throw new Error('Max retries exceeded');
}
```

### 4. Testing Your Integration

Use the provided test script to verify the endpoint works:

```bash
# In the indexer repo
npm run test:transfer-update

# Or test with curl
curl -X POST http://localhost:8787/v1/update/transfer \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer dev_test_key_12345_replace_in_production" \
  -d '{
    "collection": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
    "tokenId": "14604",
    "from": "0x1234567890abcdef1234567890abcdef12345678",
    "to": "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
    "txHash": "0xabc123...",
    "blockNumber": 52000000
  }'
```

**Verify Updates**:
```bash
# Check NFT ownership changed
curl https://lumio-nft-api.possibleorieke.workers.dev/v1/nft/0xcdc5e510323fec7a6f2301881afd3bd523023aca/14604

# Check new owner's NFTs
curl https://lumio-nft-api.possibleorieke.workers.dev/v1/wallet/0xabcdefabcdefabcdefabcdefabcdefabcdefabcd

# Check old owner's NFTs (should no longer include transferred NFT)
curl https://lumio-nft-api.possibleorieke.workers.dev/v1/wallet/0x1234567890abcdef1234567890abcdef12345678
```

## Performance Characteristics

- **API Response Time**: < 100ms for R2 reads/writes
- **Cache Invalidation**: Immediate (KV delete operation)
- **Data Consistency**: Eventually consistent (cache expires in 1 hour max)
- **Concurrency**: Unlimited (Cloudflare Workers auto-scaling)

## Security Considerations

1. **API Key Storage**: 
   - Store API key in environment variables
   - Never commit to Git
   - Rotate periodically

2. **Request Validation**:
   - Endpoint validates all required fields
   - Addresses are normalized to lowercase
   - NFT existence is verified before update

3. **Access Control**:
   - Only authenticated requests allowed
   - No public write access to R2 data

## Support & Troubleshooting

### Common Issues

**401 Unauthorized**:
- Check API key is included in `Authorization` header
- Verify key format: `Bearer YOUR_API_KEY`

**404 NFT Not Found**:
- Verify NFT exists in indexer database (check via GET endpoint first)
- Ensure collection address is correct
- Check tokenId format (should be string)

**500 Internal Server Error**:
- Check Cloudflare Worker logs (`wrangler tail`)
- Verify R2 bucket permissions
- Check for R2 storage quota limits

### Getting Help

Contact indexer team for:
- API key provisioning
- Rate limit increases (if needed)
- Bug reports or unexpected behavior
- Feature requests

## Changelog

**v1.0.0** (2025-12-02):
- Initial release
- Support for ERC721/ERC1155 Transfer events
- KV cache invalidation on updates
- Authentication via Bearer token
