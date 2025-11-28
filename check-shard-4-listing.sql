-- Check listing status for Shard Collection #4
-- Replace with your actual Shard collection address if different

-- 1. Find the Shard collection address
SELECT 
  collection_address,
  name as collection_name
FROM nft_metadata
WHERE name ILIKE '%shard%'
GROUP BY collection_address, name
LIMIT 5;

-- 2. Check token #4 in marketplace_items (Lumio Factory)
SELECT 
  id,
  contract_address,
  token_id,
  price,
  seller_wallet_address,
  is_active,
  listing_type,
  created_at,
  updated_at
FROM marketplace_items
WHERE token_id = 4
  AND contract_address ILIKE '%74316de712d9db0eb8c2f247ff7689154def6c7b%'
ORDER BY created_at DESC;

-- 3. Check token #4 in nft_metadata
SELECT 
  id,
  collection_address,
  token_id,
  name,
  owner_address,
  is_listed,
  price,
  last_synced_at,
  updated_at
FROM nft_metadata
WHERE token_id = 4
  AND collection_address ILIKE '%74316de712d9db0eb8c2f247ff7689154def6c7b%';

-- 4. Check in the enriched view
SELECT 
  collection_address,
  token_id,
  name,
  owner_address,
  lumio_marketplace_id,
  lumio_marketplace_price,
  lumio_is_active,
  lumio_seller_address,
  has_active_listing,
  active_marketplace
FROM nft_enriched_view
WHERE token_id = 4
  AND collection_address ILIKE '%74316de712d9db0eb8c2f247ff7689154def6c7b%';

-- 5. Check recent activities for this NFT
SELECT 
  id,
  activity_type,
  collection_address,
  token_id,
  from_address,
  to_address,
  price,
  transaction_hash,
  created_at
FROM activities
WHERE token_id = '4'
  AND collection_address ILIKE '%74316de712d9db0eb8c2f247ff7689154def6c7b%'
ORDER BY created_at DESC
LIMIT 10;

-- 6. Check all Shard collection listings
SELECT 
  token_id,
  price,
  is_active,
  seller_wallet_address,
  listing_type,
  updated_at
FROM marketplace_items
WHERE contract_address ILIKE '%74316de712d9db0eb8c2f247ff7689154def6c7b%'
ORDER BY token_id;
