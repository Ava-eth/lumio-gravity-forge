# Check Sale Status

## Steps to diagnose:

### 1. Check localStorage in browser console:
```javascript
localStorage.getItem('marketplace_indexer_last_block')
```
This shows what block the automatic listener has processed up to.

### 2. Check current block number:
Go to https://explorer.gravity.xyz and note the latest block number.

### 3. Run this SQL in Supabase to see the sale:
```sql
-- Check if external marketplace item was updated
SELECT 
  collection_address,
  token_id,
  price,
  listing_status,
  is_active,
  seller_address,
  buyer_address,
  block_number,
  transaction_hash,
  updated_at
FROM external_marketplace_items
WHERE seller_address = '0xb38d03ec41c4381aa8df782903901ef1146dada7'
ORDER BY updated_at DESC
LIMIT 10;

-- Check if sale activity was created
SELECT 
  activity_type,
  collection_address,
  token_id,
  seller_address,
  buyer_address,
  price,
  transaction_hash,
  is_read,
  created_at
FROM activities
WHERE user_id = (
  SELECT id FROM users 
  WHERE wallet_address ILIKE '0xb38d03ec41c4381aa8df782903901ef1146dAda7'
)
AND activity_type IN ('sale', 'purchase')
ORDER BY created_at DESC
LIMIT 10;
```

### 4. If no data, check Gravity Explorer:
- Find your sale transaction hash
- Note the block number
- Compare to lastProcessedBlock

### 5. Manual scan if needed:
- Go to `/marketplace-debug`
- Scan from (lastProcessedBlock) to (current block + 100)
- This will catch up the missing sale event

## Expected Results:
- `external_marketplace_items`: is_active=false, listing_status='sold', buyer_address filled
- `activities`: Two entries - one 'sale' for you (seller), one 'purchase' for buyer
- Both activities should have is_read=false (will show as notifications)
