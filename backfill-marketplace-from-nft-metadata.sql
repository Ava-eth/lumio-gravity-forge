-- Backfill marketplace_items from nft_metadata for all NFTs currently in escrow
-- This syncs listings that were created before the indexer started

WITH escrow_nfts AS (
  SELECT 
    collection_address,
    token_id,
    seller_address,
    marketplace_contract,
    price,
    owner_address
  FROM nft_metadata
  WHERE owner_address IN (
    '0x7626b51d7dc02d4ffe15336fcf26bacea2ff6140', -- Marketplace V2
    '0x15639cf7acbe8dc49b7b8d6595a10dff2fd3f473'  -- Marketplace V1
  )
  AND is_listed = true
  AND seller_address IS NOT NULL
  AND seller_address != '0x0000000000000000000000000000000000000000'
  AND price IS NOT NULL
)
INSERT INTO marketplace_items (
  contract_address,
  token_id,
  seller_wallet_address,
  marketplace_contract,
  price,
  currency,
  listing_type,
  is_active,
  created_at,
  updated_at
)
SELECT 
  collection_address,
  token_id,
  seller_address,
  marketplace_contract,
  price,
  'G',
  'fixed_price',
  true,
  NOW(),
  NOW()
FROM escrow_nfts
ON CONFLICT (token_id, contract_address) 
DO UPDATE SET
  seller_wallet_address = EXCLUDED.seller_wallet_address,
  marketplace_contract = EXCLUDED.marketplace_contract,
  price = EXCLUDED.price,
  is_active = true,
  updated_at = NOW()
RETURNING contract_address, token_id, seller_wallet_address, marketplace_contract, price;
