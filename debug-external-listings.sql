-- Debug: Why are external_listings showing as 0?
-- Run these queries in Supabase SQL Editor to investigate

-- 1. Check if external_marketplace_items table has data
SELECT COUNT(*) as total_external_items
FROM external_marketplace_items;

-- 2. Check active external listings
SELECT COUNT(*) as active_external_items
FROM external_marketplace_items
WHERE is_active = true;

-- 3. Check if collection_address format matches
SELECT 
  DISTINCT collection_address,
  COUNT(*) as count
FROM external_marketplace_items
WHERE is_active = true
GROUP BY collection_address
LIMIT 5;

-- 4. Check if nft_metadata has matching addresses
SELECT 
  DISTINCT collection_address,
  COUNT(*) as count
FROM nft_metadata
GROUP BY collection_address
LIMIT 5;

-- 5. Test the JOIN manually
SELECT 
  nm.collection_address as nft_address,
  nm.token_id as nft_token_id,
  em.collection_address as external_address,
  em.token_id as external_token_id,
  em.is_active,
  nm.token_id::text as nft_token_text
FROM nft_metadata nm
LEFT JOIN external_marketplace_items em 
  ON nm.collection_address = em.collection_address 
  AND nm.token_id::text = em.token_id
  AND em.is_active = true
WHERE em.id IS NOT NULL
LIMIT 5;

-- 6. Check data type of token_id in both tables
SELECT 
  'nft_metadata' as table_name,
  pg_typeof(token_id) as token_id_type
FROM nft_metadata
LIMIT 1;

-- Query 6b - external_marketplace_items token_id type
SELECT 
  'external_marketplace_items' as table_name,
  pg_typeof(token_id) as token_id_type
FROM external_marketplace_items
LIMIT 1;

-- 7. If external items exist but don't match nft_metadata
-- This means external NFTs aren't synced to nft_metadata yet
SELECT 
  em.collection_address,
  em.token_id,
  em.price,
  em.seller_address,
  CASE WHEN nm.id IS NULL THEN 'NOT IN nft_metadata' ELSE 'EXISTS' END as sync_status
FROM external_marketplace_items em
LEFT JOIN nft_metadata nm
  ON em.collection_address = nm.collection_address
  AND em.token_id = nm.token_id::text
WHERE em.is_active = true
LIMIT 10;
