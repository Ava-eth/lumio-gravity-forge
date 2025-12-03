
-- Run comprehensive backfill using only the LATEST sale for each NFT
WITH latest_owners AS (
  SELECT DISTINCT ON (collection_address, token_id) 
    LOWER(collection_address) as collection_address, 
    token_id, 
    LOWER(buyer_address) as buyer_address,
    created_at
  FROM activities
  WHERE activity_type IN ('sale', 'purchase')
    AND buyer_address IS NOT NULL
    AND collection_address IS NOT NULL
    AND token_id IS NOT NULL
  ORDER BY collection_address, token_id, created_at DESC
)
UPDATE nft_metadata nm
SET 
  owner_address = lo.buyer_address,
  is_listed = false,
  price = 0,
  seller_address = NULL,
  last_synced_at = NOW()
FROM latest_owners lo
WHERE LOWER(nm.collection_address) = lo.collection_address
  AND nm.token_id = lo.token_id
  AND LOWER(nm.owner_address) != lo.buyer_address;
