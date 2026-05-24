
UPDATE nft_metadata
SET 
  owner_address = '0x1b7aa2f821f4f1b46e193c39c2c5d071e25eb5cc',
  seller_address = '0xb38d03ec41c4381aa8df782903901ef1146dada7',
  marketplace_contract = '0x1b7aa2f821f4f1b46e193c39c2c5d071e25eb5cc',
  is_listed = true,
  price = 1,
  updated_at = now()
WHERE collection_address = '0xcb9e5df85efeedb04c087686492a9fa54db6c071'
  AND token_id IN (0, 1);
