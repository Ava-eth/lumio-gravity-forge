-- ============================================================================
-- DIAGNOSE FAILED DELIST TRANSACTION
-- ============================================================================
-- Transaction: 0xfc1ab65338a384bd60ec6aacae686053f2472998a9ace5d3c80e5363079452e9
-- From: 0xb38d03Ec41c4381aA8dF782903901ef1146dAda7
-- To (Marketplace): 0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc
-- Status: Failed
-- ============================================================================

-- Check what NFTs this user has listed
SELECT 
  'User Listed NFTs' as check_name,
  nm.collection_address,
  nm.token_id,
  nm.name,
  nm.is_listed,
  nm.seller_address,
  nm.owner_address,
  nm.marketplace_contract,
  nm.price,
  mi.is_active as marketplace_items_active,
  mi.seller_wallet_address as marketplace_items_seller
FROM nft_metadata nm
LEFT JOIN marketplace_items mi
  ON nm.collection_address = mi.contract_address
  AND nm.token_id = mi.token_id
WHERE LOWER(nm.seller_address) = LOWER('0xb38d03Ec41c4381aA8dF782903901ef1146dAda7')
  AND nm.is_listed = true
ORDER BY nm.updated_at DESC;

-- Check if there are any NFTs where owner is marketplace but seller is this user
SELECT 
  'NFTs in Marketplace' as check_name,
  collection_address,
  token_id,
  name,
  seller_address,
  owner_address,
  marketplace_contract,
  is_listed,
  price
FROM nft_metadata
WHERE LOWER(owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
  AND LOWER(seller_address) = LOWER('0xb38d03Ec41c4381aA8dF782903901ef1146dAda7')
ORDER BY updated_at DESC;

-- Check marketplace_items for this user
SELECT 
  'Marketplace Items' as check_name,
  contract_address,
  token_id,
  seller_wallet_address,
  price,
  is_active,
  marketplace_contract,
  chain_id,
  created_at,
  updated_at
FROM marketplace_items
WHERE LOWER(seller_wallet_address) = LOWER('0xb38d03Ec41c4381aA8dF782903901ef1146dAda7')
  AND is_active = true
ORDER BY updated_at DESC;

-- Check external_marketplace_items (OpenMarket)
SELECT 
  'External Marketplace Items' as check_name,
  collection_address,
  token_id,
  seller_address,
  price,
  is_active,
  listing_status,
  marketplace_name,
  created_at,
  updated_at
FROM external_marketplace_items
WHERE LOWER(seller_address) = LOWER('0xb38d03Ec41c4381aA8dF782903901ef1146dAda7')
  AND is_active = true
ORDER BY updated_at DESC;

-- ============================================================================
-- POSSIBLE ISSUES
-- ============================================================================

-- Issue 1: Listing not active in database but user thinks it is
-- Check: If is_listed = true but marketplace_items.is_active = false

-- Issue 2: Wrong marketplace contract
-- Check: If marketplace_contract != '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc'

-- Issue 3: Seller mismatch
-- Check: If seller_address != '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7'

-- Issue 4: NFT not in marketplace contract
-- Check: If owner_address != '0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc'

-- ============================================================================
-- RECOMMENDATIONS
-- ============================================================================

-- If listing is not active on-chain but shows as listed in database:
/*
UPDATE nft_metadata
SET 
  is_listed = false,
  seller_address = NULL,
  marketplace_contract = NULL,
  owner_address = '0xb38d03Ec41c4381aA8dF782903901ef1146dAda7', -- Return to user
  updated_at = NOW()
WHERE collection_address = '0x...'
  AND token_id = X;

UPDATE marketplace_items
SET 
  is_active = false,
  updated_at = NOW()
WHERE contract_address = '0x...'
  AND token_id = X;
*/

-- ============================================================================
-- SUMMARY
-- ============================================================================
-- Run these queries to identify why the delist transaction failed
-- Most likely causes:
-- 1. Listing was already delisted/sold but database not updated
-- 2. User is not the seller (wrong wallet)
-- 3. NFT is not in the marketplace contract
-- ============================================================================
