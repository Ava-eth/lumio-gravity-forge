-- ============================================================
-- CHECK MONAD DELIST ISSUES (FIXED)
-- Verify if there are actual Monad-specific delist problems
-- ============================================================

-- 1. Check all Monad NFTs that show as "listed" in database
SELECT 
  collection_address,
  token_id,
  name,
  is_listed,
  owner_address,
  seller_address,
  marketplace_contract,
  price,
  last_synced_at,
  updated_at
FROM nft_metadata
WHERE chain_id = 143
  AND is_listed = true
ORDER BY updated_at DESC;

-- 2. Check Monad marketplace items
SELECT 
  contract_address,
  token_id,
  seller_wallet_address,
  price,
  currency,
  is_active,
  marketplace_contract,
  chain_id,
  created_at,
  updated_at
FROM marketplace_items
WHERE chain_id = 143
  AND is_active = true
ORDER BY updated_at DESC;

-- 3. Check for mismatches between nft_metadata and marketplace_items on Monad
SELECT 
  nm.collection_address,
  nm.token_id,
  nm.name,
  nm.is_listed as metadata_listed,
  nm.owner_address as metadata_owner,
  nm.seller_address as metadata_seller,
  mi.is_active as marketplace_active,
  mi.seller_wallet_address as marketplace_seller,
  CASE 
    WHEN nm.is_listed = true AND (mi.is_active IS NULL OR mi.is_active = false) THEN '⚠️ Metadata says listed but marketplace says not active'
    WHEN nm.is_listed = false AND mi.is_active = true THEN '⚠️ Marketplace says active but metadata says not listed'
    WHEN nm.seller_address IS NOT NULL AND mi.seller_wallet_address IS NOT NULL 
         AND LOWER(nm.seller_address) != LOWER(mi.seller_wallet_address) THEN '⚠️ Seller mismatch'
    ELSE '✅ OK'
  END as status
FROM nft_metadata nm
LEFT JOIN marketplace_items mi 
  ON LOWER(nm.collection_address) = LOWER(mi.contract_address)
  AND nm.token_id = mi.token_id
WHERE nm.chain_id = 143
  AND (nm.is_listed = true OR mi.is_active = true)
ORDER BY nm.updated_at DESC;

-- 4. Check Monad collections with listed NFTs
SELECT 
  collection_address,
  COUNT(*) as listed_count,
  MIN(price) as floor_price,
  MAX(price) as max_price,
  AVG(price) as avg_price
FROM nft_metadata
WHERE chain_id = 143
  AND is_listed = true
  AND price IS NOT NULL
GROUP BY collection_address
ORDER BY listed_count DESC;

-- 5. Check recent activities for Monad NFTs (list/delist)
SELECT 
  a.activity_type,
  a.collection_address,
  a.token_id,
  a.from_address,
  a.to_address,
  a.seller_address,
  a.buyer_address,
  a.transaction_hash,
  a.created_at,
  a.title,
  a.message,
  nm.chain_id
FROM activities a
INNER JOIN nft_metadata nm 
  ON LOWER(a.collection_address) = LOWER(nm.collection_address)
  AND a.token_id = nm.token_id
WHERE nm.chain_id = 143
  AND a.activity_type IN ('delist', 'list', 'sale', 'purchase')
ORDER BY a.created_at DESC
LIMIT 30;

-- 6. Summary: Monad marketplace health check
SELECT 
  'Total Monad NFTs' as metric,
  COUNT(*)::text as count
FROM nft_metadata
WHERE chain_id = 143

UNION ALL

SELECT 
  'Listed Monad NFTs',
  COUNT(*)::text
FROM nft_metadata
WHERE chain_id = 143 AND is_listed = true

UNION ALL

SELECT 
  'Active Monad Marketplace Items',
  COUNT(*)::text
FROM marketplace_items
WHERE chain_id = 143 AND is_active = true

UNION ALL

SELECT 
  'Monad Collections',
  COUNT(DISTINCT collection_address)::text
FROM nft_metadata
WHERE chain_id = 143

UNION ALL

SELECT 
  'Monad Collections with Listings',
  COUNT(DISTINCT collection_address)::text
FROM nft_metadata
WHERE chain_id = 143 AND is_listed = true;

-- 7. Check if there are any NFTs where owner_address = marketplace but is_listed = false
-- (This would indicate NFTs stuck in marketplace)
SELECT 
  collection_address,
  token_id,
  name,
  owner_address,
  seller_address,
  is_listed,
  marketplace_contract,
  '⚠️ NFT in marketplace but not marked as listed' as issue
FROM nft_metadata
WHERE chain_id = 143
  AND LOWER(owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
  AND is_listed = false;

-- 8. Check for NFTs marked as listed but owner is NOT marketplace
-- (This is the main issue we're fixing)
SELECT 
  collection_address,
  token_id,
  name,
  owner_address,
  seller_address,
  is_listed,
  marketplace_contract,
  price,
  '⚠️ Marked as listed but NOT in marketplace' as issue
FROM nft_metadata
WHERE chain_id = 143
  AND is_listed = true
  AND LOWER(owner_address) != LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc');
