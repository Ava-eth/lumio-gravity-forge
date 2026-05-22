-- ============================================================================
-- DIAGNOSTIC: Find out exactly what's wrong with Monad listings
-- ============================================================================
-- Run this in Supabase SQL Editor and share ALL the output
-- ============================================================================

-- Check 1: Find NFTs owned by Monad marketplace contract
SELECT 
  '1. NFTs in Monad Marketplace Contract' as check_name,
  nm.collection_address,
  nm.token_id,
  nm.owner_address,
  nm.is_listed,
  nm.seller_address,
  nm.marketplace_contract,
  nm.price
FROM nft_metadata nm
WHERE LOWER(nm.owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
ORDER BY nm.updated_at DESC;

-- Check 2: Check marketplace_items for these NFTs
SELECT 
  '2. marketplace_items entries' as check_name,
  mi.contract_address,
  mi.token_id,
  mi.seller_wallet_address,
  mi.is_active,
  mi.chain_id,
  mi.price,
  mi.currency
FROM marketplace_items mi
WHERE mi.contract_address IN (
  SELECT collection_address 
  FROM nft_metadata 
  WHERE LOWER(owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
);

-- Check 3: Check nft_enriched_view
SELECT 
  '3. nft_enriched_view status' as check_name,
  nev.collection_address,
  nev.token_id,
  nev.is_listed,
  nev.has_active_listing,
  nev.lumio_is_active,
  nev.external_is_active,
  nev.effective_price
FROM nft_enriched_view nev
WHERE nev.collection_address IN (
  SELECT collection_address 
  FROM nft_metadata 
  WHERE LOWER(owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
);

-- Check 4: Check if unique constraint exists
SELECT 
  '4. Unique Constraint Check' as check_name,
  constraint_name,
  constraint_type
FROM information_schema.table_constraints
WHERE table_name = 'marketplace_items'
  AND constraint_name = 'marketplace_items_contract_token_unique';

-- Check 5: Check user_contracts for chain_id
SELECT 
  '5. Collection Chain ID' as check_name,
  uc.contract_address,
  uc.contract_name,
  uc.chain_id
FROM user_contracts uc
WHERE uc.contract_address IN (
  SELECT collection_address 
  FROM nft_metadata 
  WHERE LOWER(owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
);

-- Check 6: Check marketplace_collections
SELECT 
  '6. marketplace_collections' as check_name,
  mc.collection_address,
  mc.collection_name,
  mc.chain_id,
  mc.is_verified
FROM marketplace_collections mc
WHERE mc.collection_address IN (
  SELECT collection_address 
  FROM nft_metadata 
  WHERE LOWER(owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
);

-- Check 7: Check activities table for list events
SELECT 
  '7. Recent List Activities' as check_name,
  a.collection_address,
  a.token_id,
  a.activity_type,
  a.from_address,
  a.seller_address,
  a.price,
  a.currency,
  a.created_at
FROM activities a
WHERE a.collection_address IN (
  SELECT collection_address 
  FROM nft_metadata 
  WHERE LOWER(owner_address) = LOWER('0x1b7AA2f821F4f1B46e193C39C2c5d071E25EB5cc')
)
AND a.activity_type = 'list'
ORDER BY a.created_at DESC
LIMIT 10;

-- Check 8: Check if nft_id column is nullable
SELECT 
  '8. marketplace_items schema' as check_name,
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'marketplace_items'
  AND column_name IN ('nft_id', 'contract_address', 'token_id', 'chain_id', 'marketplace_contract');

-- Check 9: Try to find ANY active listings
SELECT 
  '9. All Active Listings' as check_name,
  COUNT(*) as total_active_listings,
  COUNT(CASE WHEN chain_id = 143 THEN 1 END) as monad_listings,
  COUNT(CASE WHEN chain_id = 1625 THEN 1 END) as gravity_listings
FROM marketplace_items
WHERE is_active = true;

-- Check 10: Check if trigger exists
SELECT 
  '10. Trigger Check' as check_name,
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE trigger_name = 'trigger_sync_marketplace_items';
