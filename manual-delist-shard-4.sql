-- Manual Fix: Delist Shard Collection Token #5
-- Run this in Supabase SQL Editor to manually update the database

-- 1. Update marketplace_items to set is_active = false for token #5
UPDATE marketplace_items
SET 
  is_active = false,
  updated_at = NOW()
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b'
  AND token_id = 5
  AND is_active = true;

-- 2. Update nft_metadata to clear listing status
UPDATE nft_metadata
SET 
  is_listed = false,
  price = NULL,
  updated_at = NOW()
WHERE collection_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b'
  AND token_id = 5;

-- 3. Verify the updates
SELECT 
  'marketplace_items' as table_name,
  token_id,
  is_active,
  updated_at
FROM marketplace_items
WHERE contract_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b'
  AND token_id = 5

UNION ALL

SELECT 
  'nft_metadata' as table_name,
  token_id,
  is_listed::boolean as is_active,
  updated_at
FROM nft_metadata
WHERE collection_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b'
  AND token_id = 5;

-- 4. Check the enriched view now shows it as not listed
SELECT 
  token_id,
  name,
  lumio_is_active,
  has_active_listing,
  active_marketplace
FROM nft_enriched_view
WHERE collection_address = '0x74316de712d9db0eb8c2f247ff7689154def6c7b'
  AND token_id = 5;
