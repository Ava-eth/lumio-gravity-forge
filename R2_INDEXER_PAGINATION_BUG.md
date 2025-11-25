# R2 Indexer API - Pagination Bug Report

**Date:** November 25, 2025  
**Reporter:** LUMIO NFT Marketplace Development Team  
**Severity:** High - Performance Impact

---

## Issue Summary

The `/collection/{address}/index` endpoint does not implement pagination despite documentation indicating support for `page` and `limit` parameters. This causes severe performance issues when displaying large collections.

---

## Expected Behavior (Per API Documentation)

**Endpoint:** `GET /collection/{address}/index`

**Documented Parameters:**
| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `address` | string | Yes | - | Collection contract address |
| `page` | integer | No | 1 | Page number |
| `limit` | integer | No | 12 | Items per page (max: 100) |

**Expected Response Structure:**
```json
{
  "success": true,
  "data": {
    "nfts": [ /* limited array */ ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 294790,
      "total_pages": 14740,
      "has_more": true
    }
  }
}
```

---

## Actual Behavior

The endpoint **ignores** `page` and `limit` parameters and returns **all NFTs** in the collection regardless of requested limit.

### Test Case 1: Request 20 NFTs
```bash
curl -s "https://lumio-nft-api.possibleorieke.workers.dev/v1/collection/0xcbe29f1a6685a90f68552988898baebb59ea4374/index?page=1&limit=20"
```

**Result:**
- Returns: **294,790 NFTs** (entire collection)
- Response size: **53.8 MB**
- Response time: **~2.3 seconds**
- No `pagination` field in response

### Test Case 2: Request 100 NFTs
```bash
curl -s "https://lumio-nft-api.possibleorieke.workers.dev/v1/collection/0xcbe29f1a6685a90f68552988898baebb59ea4374/index?limit=100"
```

**Result:**
- Returns: **294,790 NFTs** (entire collection)
- Response size: **53.8 MB**
- Response time: **~2.3 seconds**
- Identical response regardless of `limit` parameter

### Actual Response Structure
```json
{
  "collection_address": "0xcbe29f1a6685a90f68552988898baebb59ea4374",
  "collection_name": "Galxe - OAT",
  "total_nfts": 294790,
  "nfts": [ /* ALL 294,790 NFTs returned */ ]
}
```

**Missing:** `pagination` object entirely absent from response

---

## Performance Impact

### Network Transfer
- **53.8 MB JSON payload** for every request
- **2-3 second download time** on standard connections
- Wastes bandwidth for users who only need first page of results

### Client-Side Processing
- **JSON parsing overhead:** ~200-500ms for 53MB
- **Memory usage:** ~150MB+ for parsed object
- **React rendering:** ~100-200ms to process 294k items
- **Total delay:** 2.5-4 seconds per page load

### User Experience
- Collection pages appear "frozen" during load
- Users perceive the app as slow/broken
- Mobile users experience even worse performance
- Rate limiting (100 req/min) wasted on massive payloads

---

## Comparison with Other Endpoints

✅ **Working endpoints with pagination:**
- `GET /wallet/{address}` - Respects `page` and `limit`
- `GET /collections` - Respects `page` and `limit`
- `GET /search` - Respects `page` and `limit`

❌ **Broken endpoint:**
- `GET /collection/{address}/index` - Ignores pagination parameters

---

## Reproduction Steps

1. Pick any large collection (e.g., Galxe OAT with 294k+ NFTs)
2. Send request with `limit=20` parameter
3. Measure response size: `curl -s "URL" | wc -c`
4. Observe: Full 53MB+ response returned
5. Parse JSON: `curl -s "URL" | jq '.nfts | length'`
6. Observe: Returns count of ALL NFTs, not limited subset

---

## Recommended Fix

Implement server-side pagination for `/collection/{address}/index`:

```javascript
// Pseudocode for expected behavior
app.get('/collection/:address/index', async (req, res) => {
  const { address } = req.params;
  const page = parseInt(req.query.page) || 1;
  const limit = Math.min(parseInt(req.query.limit) || 12, 100);
  const offset = (page - 1) * limit;
  
  // Query database with LIMIT and OFFSET
  const nfts = await db.query(
    'SELECT * FROM nfts WHERE collection_address = ? LIMIT ? OFFSET ?',
    [address, limit, offset]
  );
  
  const total = await db.query(
    'SELECT COUNT(*) as count FROM nfts WHERE collection_address = ?',
    [address]
  );
  
  return res.json({
    success: true,
    data: {
      nfts: nfts,
      pagination: {
        page: page,
        limit: limit,
        total: total.count,
        total_pages: Math.ceil(total.count / limit),
        has_more: page < Math.ceil(total.count / limit)
      }
    }
  });
});
```

---

## Temporary Workaround

We've implemented client-side limiting in our application:

```typescript
// Slice array after receiving to prevent React from choking
const DISPLAY_LIMIT = 100;
const nftsToDisplay = result.nfts.slice(0, DISPLAY_LIMIT);
```

**Note:** This does NOT improve performance - still downloads 53MB, just limits rendering to 100 items.

---

## Impact Metrics

**Collections Affected:**
- Galxe - OAT: 294,790 NFTs → 53.8 MB
- Any collection with >1000 NFTs experiences unnecessary overhead
- ~30-40% of all collections on Gravity Chain

**User Impact:**
- Every collection page view = wasted 50+ MB bandwidth
- Estimated 1000+ page views/day = 50+ GB wasted daily
- Poor UX causing user complaints about "slow loading"

---

## Priority Request

Please prioritize this fix as it directly impacts:
1. ✅ User experience (2-4 second delays)
2. ✅ API rate limits (wasted on oversized responses)
3. ✅ Infrastructure costs (unnecessary bandwidth)
4. ✅ Mobile users (extreme data usage)

---

## Additional Test Collections

Test with varying collection sizes:

```bash
# Small collection (~100 NFTs) - might work fine
curl -s "https://lumio-nft-api.possibleorieke.workers.dev/v1/collection/0x[SMALL_COLLECTION]/index?limit=20"

# Medium collection (~5k NFTs) - should paginate
curl -s "https://lumio-nft-api.possibleorieke.workers.dev/v1/collection/0x[MEDIUM_COLLECTION]/index?limit=20"

# Large collection (294k+ NFTs) - critical performance issue
curl -s "https://lumio-nft-api.possibleorieke.workers.dev/v1/collection/0xcbe29f1a6685a90f68552988898baebb59ea4374/index?limit=20"
```

---

## Contact Information

For questions or testing the fix:
- **Project:** LUMIO NFT Marketplace (Gravity Chain)
- **Issue tracking:** This report can be shared via GitHub or email

Thank you for addressing this issue! 🙏
