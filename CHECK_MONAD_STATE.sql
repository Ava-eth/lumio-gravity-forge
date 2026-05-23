-- Quick check: What Monad NFTs are marked as listed?
SELECT 
  collection_address,
  token_id,
  name,
  owner_address,
  seller_address,
  is_listed,
  price,
  marketplace_contract,
  last_synced_at,
  updated_at
FROM nft_metadata
WHERE chain_id = 143
  AND is_listed = true
ORDER BY updated_at DESC;

-- Are there ANY Monad NFTs at all?
SELECT COUNT(*) as total_monad_nfts
FROM nft_metadata
WHERE chain_id = 143;

-- Monad marketplace items
SELECT 
  contract_address,
  token_id,
  seller_wallet_address,
  price,
  is_active,
  marketplace_contract
FROM marketplace_items
WHERE chain_id = 143
  AND is_active = true;
