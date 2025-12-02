# NFT Transfer Update API - Quick Guide

## What You Need

**Endpoint:**
```
POST https://lumio-nft-api.possibleorieke.workers.dev/v1/update/transfer
```

**API Key:**
```
lumio_f90b03c3746595d88822c3d12d0bf32056b6fceca3dc9f9e1a4e955397926a4d
```

**Store it securely:**
```bash
# In your .env file (don't commit this)
INDEXER_API_KEY=lumio_f90b03c3746595d88822c3d12d0bf32056b6fceca3dc9f9e1a4e955397926a4d
```

## How to Call It

When your event listener detects a Transfer event, send this:

```javascript
const response = await fetch('https://lumio-nft-api.possibleorieke.workers.dev/v1/update/transfer', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${process.env.INDEXER_API_KEY}`,
  },
  body: JSON.stringify({
    collection: '0xcdc5e510323fec7a6f2301881afd3bd523023aca', // NFT contract address
    tokenId: '14604',                                         // Token ID (as string)
    from: '0x1234...5678',                                    // Previous owner (or null for mints)
    to: '0xabcd...ef01',                                      // New owner
    txHash: '0xabc123...',                                    // Optional: transaction hash
    blockNumber: 52000000                                     // Optional: block number
  }),
});

const result = await response.json();
if (result.success) {
  console.log('✅ Ownership updated');
} else {
  console.error('❌ Update failed:', result.error);
}
```

## Request Format

**Required fields:**
- `collection` - NFT contract address (string)
- `tokenId` - Token ID (string)
- `to` - New owner address (string)

**Optional fields:**
- `from` - Previous owner address (null for mints)
- `txHash` - Transaction hash
- `blockNumber` - Block number

## Response Examples

**Success (200):**
```json
{
  "success": true,
  "message": "NFT ownership updated successfully",
  "data": {
    "collection": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
    "tokenId": "14604",
    "from": "0x1234...5678",
    "to": "0xabcd...ef01",
    "updated_at": "2025-12-02T15:35:48.379Z"
  }
}
```

**Errors:**
- `401` - Missing API key in Authorization header
- `403` - Invalid API key
- `400` - Missing required fields (collection, tokenId, or to)
- `404` - NFT doesn't exist in our system
- `500` - Server error (contact indexer team)

## Event Listener Example

```javascript
import { ethers } from 'ethers';

const provider = new ethers.JsonRpcProvider('https://rpc.gravity.xyz');
const INDEXER_API = 'https://lumio-nft-api.possibleorieke.workers.dev/v1/update/transfer';
const API_KEY = process.env.INDEXER_API_KEY;

// Listen for all NFT transfers on Gravity Chain
const transferFilter = {
  topics: [ethers.id('Transfer(address,address,uint256)')],
};

provider.on(transferFilter, async (log) => {
  const iface = new ethers.Interface([
    'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
  ]);
  const parsed = iface.parseLog(log);

  // Update indexer
  await fetch(INDEXER_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      collection: log.address,
      tokenId: parsed.args.tokenId.toString(),
      from: parsed.args.from === ethers.ZeroAddress ? null : parsed.args.from,
      to: parsed.args.to,
      txHash: log.transactionHash,
      blockNumber: log.blockNumber,
    }),
  });
});
```

## Error Handling

Add retry logic for server errors (500):

```javascript
async function updateIndexer(data, retries = 3) {
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await fetch(INDEXER_API, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(data),
      });

      const result = await res.json();
      
      // Success - return
      if (result.success) return result;
      
      // Client error (400, 401, 403, 404) - don't retry
      if (res.status >= 400 && res.status < 500) {
        throw new Error(result.error);
      }
      
      // Server error (500+) - retry with backoff
      if (i < retries) {
        await new Promise(r => setTimeout(r, 1000 * i));
      }
    } catch (error) {
      if (i === retries) throw error;
    }
  }
}
```

## Testing

Test with curl:

```bash
curl -X POST https://lumio-nft-api.possibleorieke.workers.dev/v1/update/transfer \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer lumio_f90b03c3746595d88822c3d12d0bf32056b6fceca3dc9f9e1a4e955397926a4d" \
  -d '{
    "collection": "0xcdc5e510323fec7a6f2301881afd3bd523023aca",
    "tokenId": "1",
    "from": "0x742d35cc6634c0532925a3b844bc9e7595f0beb",
    "to": "0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473"
  }'
```

Verify ownership changed:

```bash
curl https://lumio-nft-api.possibleorieke.workers.dev/v1/nft/0xcdc5e510323fec7a6f2301881afd3bd523023aca/1
```

## What Happens

When you call this API:
1. We update the NFT's owner in our storage
2. We remove the NFT from the old owner's list
3. We add the NFT to the new owner's list
4. We clear the cache so fresh data is served

Next time someone queries the NFT or wallet, they get the updated ownership.

## Performance

- Response time: < 100ms
- Rate limit: 100,000 requests/day (free tier)
- No concurrency limits

## Security

- ✅ Always use HTTPS
- ✅ Store API key in environment variables
- ✅ Never commit API key to Git
- ✅ Rotate key every 90 days (we'll notify you)

## Need Help?

Contact indexer team for:
- Questions about the API
- Rate limit increases
- Bug reports
- API key rotation

---

**Status:** ✅ Live and tested  
**Last Updated:** 2025-12-02
