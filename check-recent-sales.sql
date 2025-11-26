-- Check for recent Bought events that should have been processed
-- Replace with your wallet address
SELECT 
  'External marketplace items' as source,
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
  OR buyer_address = '0xb38d03ec41c4381aa8df782903901ef1146dada7'
ORDER BY updated_at DESC
LIMIT 20;
