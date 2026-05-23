SELECT 
  collection_address,
  token_id,
  name,
  is_listed,
  seller_address,
  owner_address,
  marketplace_contract
FROM nft_metadata
WHERE LOWER(seller_address) = LOWER('0xb38d03Ec41c4381aA8dF782903901ef1146dAda7')
  OR LOWER(owner_address) = LOWER('0xb38d03Ec41c4381aA8dF782903901ef1146dAda7')
ORDER BY updated_at DESC
LIMIT 10;
