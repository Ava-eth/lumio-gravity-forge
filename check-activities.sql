-- Check user
SELECT id, wallet_address FROM users 
WHERE wallet_address ILIKE '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7';

-- Check activities for this user
SELECT 
  activity_type,
  collection_address,
  token_id,
  seller_address,
  price,
  is_read,
  created_at
FROM activities 
WHERE user_id = (
  SELECT id FROM users 
  WHERE wallet_address ILIKE '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7'
)
ORDER BY created_at DESC 
LIMIT 20;

-- Check external marketplace items
SELECT 
  token_id,
  price,
  listing_status,
  is_active,
  list_id,
  block_number,
  transaction_hash
FROM external_marketplace_items
WHERE collection_address = '0x7b64d4cc248fd06b95899a9b74c3ec27cb2d94c0'
AND token_id IN ('7488', '7490')
ORDER BY block_number DESC;
